/**
 * Screen & Camera Sharing Service for Classroom Examination Monitoring
 * Uses browser getDisplayMedia() and getUserMedia() with robust WebRTC peer connections.
 * Dual-stream architecture:
 * Supports independent and simultaneous 'screen' and 'camera' streams per student.
 * Dual-signaling architecture:
 * 1. Server-Relayed WebSockets (wss://<host>:8000/ws/signaling/...) for physical LAN multi-laptop stream routing
 * 2. BroadcastChannel (`exam_screen_stream_<examId>`) for instant zero-dependency local tab loopback
 */

import { getWsBaseUrl } from './api';

const DEFAULT_STUN_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun.relay.metered.ca:80' },
];

const DEFAULT_TURN_SERVERS = [
  {
    urls: 'turn:openrelay.metered.ca:80',
    username: 'openrelayproject',
    credential: 'openrelayproject',
  },
  {
    urls: 'turn:openrelay.metered.ca:443',
    username: 'openrelayproject',
    credential: 'openrelayproject',
  },
  {
    urls: 'turn:openrelay.metered.ca:443?transport=tcp',
    username: 'openrelayproject',
    credential: 'openrelayproject',
  },
];

export const getRtcConfig = () => {
  const rawStun = import.meta.env?.VITE_STUN_URLS || '';
  const envStunUrls = rawStun
    .split(',')
    .map((u) => u.trim())
    .filter(Boolean);

  const stunSet = new Set([
    ...DEFAULT_STUN_SERVERS.map((s) => s.urls),
    ...envStunUrls,
  ]);
  const iceServers = Array.from(stunSet).map((urls) => ({ urls }));

  // Always include OpenRelay TURN servers so mobile 4G/5G and symmetric NAT peers connect
  DEFAULT_TURN_SERVERS.forEach((turnEntry) => {
    iceServers.push({ ...turnEntry });
  });

  const rawTurn = import.meta.env?.VITE_TURN_URL || '';
  const turnUrls = rawTurn
    .split(',')
    .map((u) => u.trim())
    .filter(Boolean);

  if (turnUrls.length > 0) {
    iceServers.push({
      urls: turnUrls,
      username: import.meta.env?.VITE_TURN_USERNAME || '',
      credential: import.meta.env?.VITE_TURN_CREDENTIAL || '',
    });
  }

  return {
    iceServers,
    iceCandidatePoolSize: 4,
  };
};

const flushIceCandidates = async (pc, queue) => {
  if (!pc || !Array.isArray(queue) || queue.length === 0) return;
  const buffered = queue.splice(0, queue.length);
  for (const cand of buffered) {
    try {
      await pc.addIceCandidate(new RTCIceCandidate(cand));
    } catch (err) {
      console.warn('[ScreenShare] Failed to flush buffered ICE candidate:', err);
    }
  }
};

const getWsSignalingUrl = (examId, studentId) => {
  const base = getWsBaseUrl();
  return `${base.replace(/\/+$/, '')}/ws/signaling/${examId}/${studentId}`;
};

class ScreenShareManager {
  constructor() {
    // Screen sharing state
    this.localScreenStream = null;
    this.screenPeerConnection = null;
    this.screenPendingCandidates = [];
    this.isNegotiatingScreen = false;
    this.initialScreenOfferSent = false;

    // Camera sharing state
    this.localCameraStream = null;
    this.cameraPeerConnection = null;
    this.cameraPendingCandidates = [];
    this.isNegotiatingCamera = false;
    this.initialCameraOfferSent = false;

    // Shared signaling state
    this.signalingChannel = null;
    this.wsSignaling = null;
    this.activeExamId = null;
    this.activeStudentId = null;

    // Callbacks
    this.screenOnStatusChange = null;
    this.cameraOnStatusChange = null;
  }

  // Backward compatibility getters
  get localStream() {
    return this.localScreenStream;
  }

  get peerConnection() {
    return this.screenPeerConnection;
  }

  /**
   * Check if getDisplayMedia is supported in the current browser context.
   */
  isSupported() {
    return !!(
      typeof navigator !== 'undefined' &&
      navigator.mediaDevices &&
      typeof navigator.mediaDevices.getDisplayMedia === 'function'
    );
  }

  /**
   * Check if getUserMedia is supported in the current browser context.
   */
  isCameraSupported() {
    return !!(
      typeof navigator !== 'undefined' &&
      navigator.mediaDevices &&
      typeof navigator.mediaDevices.getUserMedia === 'function'
    );
  }

  /**
   * Unified signal dispatch helper across BroadcastChannel & Server WebSocket.
   */
  dispatchSignal(msg) {
    if (this.signalingChannel) {
      try {
        this.signalingChannel.postMessage(msg);
      } catch {}
    }
    if (this.wsSignaling && this.wsSignaling.readyState === WebSocket.OPEN) {
      try {
        this.wsSignaling.send(JSON.stringify(msg));
      } catch {}
    }
  }

  /**
   * Initializes or keeps alive the shared signaling channels (WebSocket & BroadcastChannel).
   */
  ensureSignaling(examId, studentId) {
    this.activeExamId = examId;
    this.activeStudentId = studentId;

    // 1. Local BroadcastChannel (same-browser loopback fallback)
    if (!this.signalingChannel) {
      const channelName = `exam_screen_stream_${examId}`;
      try {
        this.signalingChannel = new BroadcastChannel(channelName);
        this.signalingChannel.onmessage = async (event) => {
          if (event.data && (!event.data.examId || event.data.examId === examId)) {
            await this.handleTeacherSignal(event.data);
          }
        };
      } catch (err) {
        console.warn('[ScreenShare] BroadcastChannel initialization notice:', err);
      }
    }

    // 2. Server-Relayed WebSocket Channel (LAN cross-laptop primary)
    if (!this.wsSignaling || this.wsSignaling.readyState === WebSocket.CLOSED || this.wsSignaling.readyState === WebSocket.CLOSING) {
      try {
        const wsUrl = getWsSignalingUrl(examId, studentId);
        this.wsSignaling = new WebSocket(wsUrl);

        this.wsSignaling.onopen = () => {
          console.log('[ScreenShare] Signaling WebSocket connected, awaiting signaling_ready...');
        };

        this.wsSignaling.onmessage = async (event) => {
          try {
            const data = JSON.parse(event.data);
            if (data?.type === 'signaling_ready') {
              // Dispatch offers for any active streams once WebSocket signaling is ready
              if (this.localScreenStream && this.screenPeerConnection) {
                if (!this.initialScreenOfferSent) {
                  this.initialScreenOfferSent = true;
                  await this.renegotiateOffer();
                } else if (this.screenPeerConnection.connectionState !== 'connected') {
                  await this.renegotiateOffer({ iceRestart: true });
                }
              }
              if (this.localCameraStream && this.cameraPeerConnection) {
                if (!this.initialCameraOfferSent) {
                  this.initialCameraOfferSent = true;
                  await this.renegotiateCameraOffer();
                } else if (this.cameraPeerConnection.connectionState !== 'connected') {
                  await this.renegotiateCameraOffer({ iceRestart: true });
                }
              }
            } else {
              await this.handleTeacherSignal(data);
            }
          } catch (err) {
            console.warn('[ScreenShare] Failed to parse signaling frame:', err);
          }
        };

        this.wsSignaling.onerror = (err) => {
          console.warn('[ScreenShare] Signaling WebSocket error:', err);
        };
      } catch (err) {
        console.warn('[ScreenShare] Server WebSocket initialization error:', err);
      }
    }
  }

  /**
   * Handle incoming signals from the teacher for student streams.
   */
  async handleTeacherSignal(msg) {
    if (!msg) return;
    const targetId = msg.student_id || msg.studentId;
    if (targetId && targetId !== this.activeStudentId) return;

    const streamType = msg.streamType || 'screen';

    // Teacher requests fresh offer (e.g. newly connected or refreshed teacher dashboard)
    if (msg.type === 'request_offer') {
      console.log(`[ScreenShare] Teacher requested offer (target: ${msg.streamType || 'all'}), renegotiating...`);
      if (!msg.streamType || msg.streamType === 'screen') {
        if (this.localScreenStream && this.screenPeerConnection) {
          await this.renegotiateOffer({ iceRestart: true });
        }
      }
      if (!msg.streamType || msg.streamType === 'camera') {
        if (this.localCameraStream && this.cameraPeerConnection) {
          await this.renegotiateCameraOffer({ iceRestart: true });
        }
      }
      return;
    }

    if (msg.type === 'answer') {
      const pc = streamType === 'camera' ? this.cameraPeerConnection : this.screenPeerConnection;
      const pending = streamType === 'camera' ? this.cameraPendingCandidates : this.screenPendingCandidates;
      const onStatus = streamType === 'camera' ? this.cameraOnStatusChange : this.screenOnStatusChange;

      if (pc) {
        try {
          const desc = new RTCSessionDescription(msg.sdp || msg);
          if (pc.signalingState === 'have-local-offer') {
            await pc.setRemoteDescription(desc);
            await flushIceCandidates(pc, pending);
            if (onStatus) onStatus('active');
          } else {
            console.warn(`[ScreenShare] Ignored ${streamType} answer: signalingState is ${pc.signalingState}`);
          }
        } catch (err) {
          console.warn(`[ScreenShare] Student failed to set remote ${streamType} answer:`, err);
        }
      }
    } else if (msg.type === 'teacher_ice' || msg.type === 'ice_candidate') {
      const cand = msg.candidate;
      if (cand) {
        const pc = streamType === 'camera' ? this.cameraPeerConnection : this.screenPeerConnection;
        const pending = streamType === 'camera' ? this.cameraPendingCandidates : this.screenPendingCandidates;

        if (pc && pc.remoteDescription) {
          try {
            await pc.addIceCandidate(new RTCIceCandidate(cand));
          } catch (err) {
            console.warn(`[ScreenShare] Student failed to add teacher ${streamType} ICE candidate:`, err);
          }
        } else {
          pending.push(cand);
        }
      }
    }
  }

  /**
   * Start screen sharing from student browser.
   */
  async startCapture({ examId, studentId, onEnded, onStatusChange }) {
    if (!this.isSupported()) {
      const isHttps = typeof window !== 'undefined' && window.location.protocol === 'https:';
      const isLocal = typeof window !== 'undefined' && (
        window.location.hostname === 'localhost' ||
        window.location.hostname === '127.0.0.1' ||
        window.location.hostname === '[::1]'
      );
      if (!isHttps && !isLocal) {
        throw new Error('Screen sharing requires HTTPS on remote network IPs. Available on localhost.');
      }
      throw new Error('Screen capture is not supported in this browser.');
    }

    // Stop existing screen stream if running
    this.stopScreenOnly();

    this.activeExamId = examId;
    this.activeStudentId = studentId;
    this.screenPendingCandidates = [];
    this.isNegotiatingScreen = false;
    this.initialScreenOfferSent = false;
    this.screenOnStatusChange = onStatusChange;

    try {
      // Prompt candidate for native screen/window approval
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          cursor: 'always',
          displaySurface: 'monitor',
          frameRate: { ideal: 15, max: 30 },
        },
        audio: false,
      });

      this.localScreenStream = stream;

      // Handle user stopping stream via browser native floating bar
      const videoTrack = stream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.onended = () => {
          this.stopCapture();
          if (onEnded) onEnded();
          if (onStatusChange) onStatusChange('stopped');
        };
      }

      // Setup WebRTC peer connection for screen
      this.screenPeerConnection = new RTCPeerConnection(getRtcConfig());
      stream.getTracks().forEach((track) => {
        this.screenPeerConnection.addTrack(track, stream);
      });

      this.screenPeerConnection.onicecandidate = (event) => {
        if (event.candidate) {
          this.dispatchSignal({
            type: 'ice_candidate',
            streamType: 'screen',
            examId,
            studentId,
            candidate: event.candidate,
          });
        }
      };

      this.ensureSignaling(examId, studentId);

      // Trigger initial offer
      setTimeout(async () => {
        if (!this.initialScreenOfferSent && this.screenPeerConnection) {
          this.initialScreenOfferSent = true;
          await this.renegotiateOffer();
        }
      }, 350);

      if (onStatusChange) onStatusChange('active');
      return stream;
    } catch (err) {
      this.stopCapture();
      if (onStatusChange) onStatusChange('stopped');
      throw err;
    }
  }

  /**
   * Start webcam sharing from student browser.
   */
  async startCamera({ examId, studentId, onEnded, onStatusChange }) {
    if (!this.isCameraSupported()) {
      throw new Error('Camera capture is not supported in this browser.');
    }

    // Stop existing camera stream if running
    this.stopCameraOnly();

    this.activeExamId = examId;
    this.activeStudentId = studentId;
    this.cameraPendingCandidates = [];
    this.isNegotiatingCamera = false;
    this.initialCameraOfferSent = false;
    this.cameraOnStatusChange = onStatusChange;

    try {
      // Prompt candidate for webcam access
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 640 },
          height: { ideal: 360 },
          frameRate: { ideal: 15, max: 24 },
        },
        audio: false,
      });

      this.localCameraStream = stream;

      const videoTrack = stream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.onended = () => {
          this.stopCamera();
          if (onEnded) onEnded();
          if (onStatusChange) onStatusChange('stopped');
        };
      }

      // Setup WebRTC peer connection for camera
      this.cameraPeerConnection = new RTCPeerConnection(getRtcConfig());
      stream.getTracks().forEach((track) => {
        this.cameraPeerConnection.addTrack(track, stream);
      });

      this.cameraPeerConnection.onicecandidate = (event) => {
        if (event.candidate) {
          this.dispatchSignal({
            type: 'ice_candidate',
            streamType: 'camera',
            examId,
            studentId,
            candidate: event.candidate,
          });
        }
      };

      this.ensureSignaling(examId, studentId);

      // Trigger initial camera offer
      setTimeout(async () => {
        if (!this.initialCameraOfferSent && this.cameraPeerConnection) {
          this.initialCameraOfferSent = true;
          await this.renegotiateCameraOffer();
        }
      }, 350);

      if (onStatusChange) onStatusChange('active');
      return stream;
    } catch (err) {
      this.stopCamera();
      if (onStatusChange) onStatusChange('stopped');
      throw err;
    }
  }

  /**
   * Renegotiates SDP offer for screen sharing.
   */
  async renegotiateOffer(options = {}) {
    if (!this.screenPeerConnection || !this.activeExamId || !this.activeStudentId) return;

    if (this.isNegotiatingScreen) {
      console.log('[ScreenShare] Screen negotiation already in progress, skipping overlapping call');
      return;
    }

    if (this.screenPeerConnection.signalingState !== 'stable' && !options.iceRestart) {
      console.log(`[ScreenShare] Skipping screen offer; current signalingState: ${this.screenPeerConnection.signalingState}`);
      return;
    }

    this.isNegotiatingScreen = true;
    try {
      const offer = await this.screenPeerConnection.createOffer({
        offerToReceiveAudio: false,
        offerToReceiveVideo: false,
        iceRestart: !!options.iceRestart,
      });

      if (!this.screenPeerConnection) return;
      await this.screenPeerConnection.setLocalDescription(offer);

      this.dispatchSignal({
        type: 'offer',
        streamType: 'screen',
        examId: this.activeExamId,
        studentId: this.activeStudentId,
        sdp: offer,
      });
    } catch (err) {
      console.warn('[ScreenShare] Failed to dispatch screen share offer:', err);
    } finally {
      this.isNegotiatingScreen = false;
    }
  }

  /**
   * Renegotiates SDP offer for camera stream.
   */
  async renegotiateCameraOffer(options = {}) {
    if (!this.cameraPeerConnection || !this.activeExamId || !this.activeStudentId) return;

    if (this.isNegotiatingCamera) {
      console.log('[ScreenShare] Camera negotiation already in progress, skipping overlapping call');
      return;
    }

    if (this.cameraPeerConnection.signalingState !== 'stable' && !options.iceRestart) {
      console.log(`[ScreenShare] Skipping camera offer; current signalingState: ${this.cameraPeerConnection.signalingState}`);
      return;
    }

    this.isNegotiatingCamera = true;
    try {
      const offer = await this.cameraPeerConnection.createOffer({
        offerToReceiveAudio: false,
        offerToReceiveVideo: false,
        iceRestart: !!options.iceRestart,
      });

      if (!this.cameraPeerConnection) return;
      await this.cameraPeerConnection.setLocalDescription(offer);

      this.dispatchSignal({
        type: 'offer',
        streamType: 'camera',
        examId: this.activeExamId,
        studentId: this.activeStudentId,
        sdp: offer,
      });
    } catch (err) {
      console.warn('[ScreenShare] Failed to dispatch camera offer:', err);
    } finally {
      this.isNegotiatingCamera = false;
    }
  }

  /**
   * Internal helper to stop only the screen capture tracks and connection.
   */
  stopScreenOnly() {
    if (this.localScreenStream) {
      this.localScreenStream.getTracks().forEach((track) => {
        try { track.stop(); } catch {}
      });
      this.localScreenStream = null;
    }

    if (this.screenPeerConnection) {
      try { this.screenPeerConnection.close(); } catch {}
      this.screenPeerConnection = null;
    }

    this.screenPendingCandidates = [];
    this.isNegotiatingScreen = false;
    this.initialScreenOfferSent = false;
    this.screenOnStatusChange = null;
  }

  /**
   * Internal helper to stop only the camera tracks and connection.
   */
  stopCameraOnly() {
    if (this.localCameraStream) {
      this.localCameraStream.getTracks().forEach((track) => {
        try { track.stop(); } catch {}
      });
      this.localCameraStream = null;
    }

    if (this.cameraPeerConnection) {
      try { this.cameraPeerConnection.close(); } catch {}
      this.cameraPeerConnection = null;
    }

    this.cameraPendingCandidates = [];
    this.isNegotiatingCamera = false;
    this.initialCameraOfferSent = false;
    this.cameraOnStatusChange = null;
  }

  /**
   * Stop screen sharing from student browser without interrupting camera.
   */
  stopCapture() {
    const examId = this.activeExamId;
    const studentId = this.activeStudentId;

    this.stopScreenOnly();

    if (examId && studentId) {
      this.dispatchSignal({
        type: 'stopped',
        streamType: 'screen',
        examId,
        studentId,
      });
    }

    // Only close signaling if camera is ALSO not active
    if (!this.localCameraStream) {
      this.closeSignaling();
    }
  }

  /**
   * Stop camera sharing from student browser without interrupting screen sharing.
   */
  stopCamera() {
    const examId = this.activeExamId;
    const studentId = this.activeStudentId;

    this.stopCameraOnly();

    if (examId && studentId) {
      this.dispatchSignal({
        type: 'stopped',
        streamType: 'camera',
        examId,
        studentId,
      });
    }

    // Only close signaling if screen is ALSO not active
    if (!this.localScreenStream) {
      this.closeSignaling();
    }
  }

  /**
   * Cleanly stop all active streams and close signaling.
   */
  stopAll() {
    const examId = this.activeExamId;
    const studentId = this.activeStudentId;

    this.stopScreenOnly();
    this.stopCameraOnly();

    if (examId && studentId) {
      this.dispatchSignal({
        type: 'stopped',
        examId,
        studentId,
      });
    }

    this.closeSignaling();
  }

  /**
   * Closes WebSocket and BroadcastChannel signaling connections.
   */
  closeSignaling() {
    if (this.signalingChannel) {
      try { this.signalingChannel.close(); } catch {}
      this.signalingChannel = null;
    }

    if (this.wsSignaling) {
      try {
        this.wsSignaling.close();
      } catch {}
      this.wsSignaling = null;
    }

    this.activeExamId = null;
    this.activeStudentId = null;
  }

  /**
   * Teacher Multi-Student Screen & Camera Receiver Controller
   * Subscribes to live screen and camera streams for ALL sharing students in the examination.
   * Maintains persistent concurrent RTCPeerConnection instances per student and stream type.
   */
  subscribeToStudentScreen(examId, targetStudentId, { onStream, onStatusChange, sendTeacherSignal }) {
    let channel = null;
    let isSubscribed = true;

    // Track connections independently: studentId -> RTCPeerConnection
    const screenConnections = new Map();
    const cameraConnections = new Map();
    const screenPendingCandidates = new Map();
    const cameraPendingCandidates = new Map();

    const cleanup = () => {
      isSubscribed = false;
      screenConnections.forEach((pc) => {
        try { pc.close(); } catch {}
      });
      cameraConnections.forEach((pc) => {
        try { pc.close(); } catch {}
      });
      screenConnections.clear();
      cameraConnections.clear();
      screenPendingCandidates.clear();
      cameraPendingCandidates.clear();
      if (channel) {
        try { channel.close(); } catch {}
        channel = null;
      }
    };

    const sendSignalToStudent = (signal) => {
      if (!isSubscribed) return;
      if (channel) {
        try { channel.postMessage(signal); } catch {}
      }
      if (typeof sendTeacherSignal === 'function') {
        sendTeacherSignal({
          event: 'webrtc_signal',
          data: signal,
        });
      }
    };

    const handleOffer = async (sdp, sId, streamType = 'screen') => {
      if (!isSubscribed || !sId) return;
      if (targetStudentId && sId !== targetStudentId) return;

      const connMap = streamType === 'camera' ? cameraConnections : screenConnections;
      const candMap = streamType === 'camera' ? cameraPendingCandidates : screenPendingCandidates;

      // Close previous connection for this specific student and streamType if present
      let pc = connMap.get(sId);
      const hadPreviousPc = Boolean(pc);
      if (pc) {
        try { pc.close(); } catch {}
      }

      pc = new RTCPeerConnection(getRtcConfig());
      connMap.set(sId, pc);
      if (hadPreviousPc || !candMap.has(sId)) {
        candMap.set(sId, []);
      }

      pc.ontrack = (event) => {
        if (!isSubscribed) return;
        const remoteStream = (event.streams && event.streams[0])
          ? event.streams[0]
          : (event.track ? new MediaStream([event.track]) : null);

        if (remoteStream) {
          if (onStream) onStream(remoteStream, sId, streamType);
          if (onStatusChange) onStatusChange('active', sId, streamType);

          // Ensure remote <video> elements begin playback immediately on mobile and desktop browsers
          const triggerVideoPlay = () => {
            if (typeof document === 'undefined') return;
            document.querySelectorAll('video').forEach((videoEl) => {
              if (videoEl.srcObject === remoteStream) {
                videoEl.muted = true;
                videoEl.playsInline = true;
                videoEl.play().catch(() => {});
              }
            });
          };

          if (typeof requestAnimationFrame === 'function') {
            requestAnimationFrame(triggerVideoPlay);
          } else {
            setTimeout(triggerVideoPlay, 0);
          }

          if (event.track) {
            event.track.onunmute = () => {
              if (!isSubscribed) return;
              if (onStream) onStream(remoteStream, sId, streamType);
              triggerVideoPlay();
            };
          }
        }
      };

      pc.onicecandidate = (event) => {
        if (event.candidate && isSubscribed) {
          sendSignalToStudent({
            type: 'teacher_ice',
            streamType,
            examId,
            studentId: sId,
            candidate: event.candidate,
          });
        }
      };

      const handleFail = () => {
        try { pc.close(); } catch {}
        connMap.delete(sId);
        candMap.delete(sId);
        if (onStatusChange) onStatusChange('stopped', sId, streamType);
      };

      pc.onconnectionstatechange = () => {
        const state = pc.connectionState;
        if (state === 'failed' || state === 'closed') {
          console.log(`[ScreenShare] Student ${sId} ${streamType} WebRTC state: ${state}`);
          handleFail();
        }
      };

      pc.oniceconnectionstatechange = () => {
        const state = pc.iceConnectionState;
        if (state === 'failed' || state === 'closed') {
          console.log(`[ScreenShare] Student ${sId} ${streamType} ICE state: ${state}`);
          handleFail();
        }
      };

      try {
        await pc.setRemoteDescription(new RTCSessionDescription(sdp));

        const buffered = candMap.get(sId) || [];
        await flushIceCandidates(pc, buffered);
        candMap.set(sId, []);

        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);

        sendSignalToStudent({
          type: 'answer',
          streamType,
          examId,
          studentId: sId,
          sdp: answer,
        });
      } catch (err) {
        console.warn(`[ScreenShare] Teacher failed to handle ${streamType} offer for student ${sId}:`, err);
      }
    };

    const handleSignalMessage = (msg) => {
      if (!isSubscribed || !msg) return;
      const sId = msg.studentId || msg.student_id;
      if (!sId) return;
      if (targetStudentId && sId !== targetStudentId) return;

      const streamType = msg.streamType || 'screen';

      if (msg.type === 'offer' && msg.sdp) {
        handleOffer(msg.sdp, sId, streamType);
      } else if (msg.type === 'ice_candidate' && msg.candidate) {
        const connMap = streamType === 'camera' ? cameraConnections : screenConnections;
        const candMap = streamType === 'camera' ? cameraPendingCandidates : screenPendingCandidates;
        const pc = connMap.get(sId);

        if (pc && pc.remoteDescription) {
          try {
            pc.addIceCandidate(new RTCIceCandidate(msg.candidate));
          } catch {}
        } else {
          const list = candMap.get(sId) || [];
          list.push(msg.candidate);
          candMap.set(sId, list);
        }
      } else if (msg.type === 'stopped') {
        if (msg.streamType === 'camera') {
          const pc = cameraConnections.get(sId);
          if (pc) {
            try { pc.close(); } catch {}
            cameraConnections.delete(sId);
          }
          cameraPendingCandidates.delete(sId);
          if (onStatusChange) onStatusChange('stopped', sId, 'camera');
        } else if (msg.streamType === 'screen') {
          const pc = screenConnections.get(sId);
          if (pc) {
            try { pc.close(); } catch {}
            screenConnections.delete(sId);
          }
          screenPendingCandidates.delete(sId);
          if (onStatusChange) onStatusChange('stopped', sId, 'screen');
        } else {
          // Untagged stop (e.g. candidate completely disconnected or refreshed)
          const screenPc = screenConnections.get(sId);
          if (screenPc) {
            try { screenPc.close(); } catch {}
            screenConnections.delete(sId);
          }
          screenPendingCandidates.delete(sId);

          const cameraPc = cameraConnections.get(sId);
          if (cameraPc) {
            try { cameraPc.close(); } catch {}
            cameraConnections.delete(sId);
          }
          cameraPendingCandidates.delete(sId);

          if (onStatusChange) {
            onStatusChange('stopped', sId, 'screen');
            onStatusChange('stopped', sId, 'camera');
          }
        }
      }
    };

    // 1. Listen on BroadcastChannel for same-laptop preview fallback
    try {
      const channelName = `exam_screen_stream_${examId}`;
      channel = new BroadcastChannel(channelName);
      channel.onmessage = (event) => {
        if (event.data && (!event.data.examId || event.data.examId === examId)) {
          handleSignalMessage(event.data);
        }
      };
    } catch {}

    // Explicit helper method for teacher to request fresh offers from active students
    const requestOffers = (sId = null, streamType = null) => {
      sendSignalToStudent({
        type: 'request_offer',
        examId,
        studentId: sId || targetStudentId || null,
        streamType: streamType || null,
      });
    };

    // Initial offer request (e.g. for BroadcastChannel fallback)
    requestOffers();

    return {
      cleanup,
      handleRemoteSignal: handleSignalMessage,
      requestOffers,
    };
  }
}

export const screenShareService = new ScreenShareManager();
export default screenShareService;
