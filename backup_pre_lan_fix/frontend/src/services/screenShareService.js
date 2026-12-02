/**
 * Screen Sharing Service for Classroom Examination Monitoring
 * Uses browser getDisplayMedia() and lightweight WebRTC peer connection
 * with BroadcastChannel signaling for zero-dependency live screen preview.
 */

const RTC_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
  ],
};

class ScreenShareManager {
  constructor() {
    this.localStream = null;
    this.peerConnection = null;
    this.signalingChannel = null;
    this.activeExamId = null;
    this.activeStudentId = null;
    this.pendingCandidates = [];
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

    // Stop existing stream if already running
    this.stopCapture();

    this.activeExamId = examId;
    this.activeStudentId = studentId;
    this.pendingCandidates = [];

    try {
      // 1. Prompt candidate for native screen/window approval
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          cursor: 'always',
          displaySurface: 'monitor',
          frameRate: { ideal: 15, max: 30 },
        },
        audio: false,
      });

      this.localStream = stream;

      // Handle user stopping stream via browser native floating bar
      const videoTrack = stream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.onended = () => {
          this.stopCapture();
          if (onEnded) onEnded();
          if (onStatusChange) onStatusChange('stopped');
        };
      }

      // 2. Setup WebRTC peer connection
      this.peerConnection = new RTCPeerConnection(RTC_CONFIG);
      stream.getTracks().forEach((track) => {
        this.peerConnection.addTrack(track, stream);
      });

      // 3. Open signaling channel
      const channelName = `exam_screen_stream_${examId}`;
      this.signalingChannel = new BroadcastChannel(channelName);

      this.peerConnection.onicecandidate = (event) => {
        if (event.candidate && this.signalingChannel) {
          try {
            this.signalingChannel.postMessage({
              type: 'ice_candidate',
              examId,
              studentId,
              candidate: event.candidate,
            });
          } catch {}
        }
      };

      // Listen for teacher response or request
      this.signalingChannel.onmessage = async (event) => {
        const msg = event.data;
        if (!msg || msg.examId !== examId) return;

        // Teacher requests fresh offer
        if (msg.type === 'request_offer' && (!msg.studentId || msg.studentId === studentId)) {
          await this.renegotiateOffer();
        }

        // Teacher sends SDP answer
        if (msg.type === 'answer' && msg.studentId === studentId && this.peerConnection) {
          try {
            await this.peerConnection.setRemoteDescription(new RTCSessionDescription(msg.sdp));
            // Flush any buffered teacher ICE candidates
            if (this.pendingCandidates.length > 0) {
              for (const cand of this.pendingCandidates) {
                try {
                  await this.peerConnection.addIceCandidate(new RTCIceCandidate(cand));
                } catch {}
              }
              this.pendingCandidates = [];
            }
            if (onStatusChange) onStatusChange('active');
          } catch (err) {
            console.warn('Student failed to set remote answer:', err);
          }
        }

        // Teacher sends ICE candidate
        if (msg.type === 'teacher_ice' && msg.studentId === studentId) {
          if (this.peerConnection && this.peerConnection.remoteDescription) {
            try {
              await this.peerConnection.addIceCandidate(new RTCIceCandidate(msg.candidate));
            } catch (err) {
              console.warn('Student failed to add teacher ICE candidate:', err);
            }
          } else {
            this.pendingCandidates.push(msg.candidate);
          }
        }
      };

      // 4. Create and dispatch initial offer
      await this.renegotiateOffer();

      if (onStatusChange) onStatusChange('active');
      return stream;
    } catch (err) {
      this.stopCapture();
      if (onStatusChange) onStatusChange('stopped');
      throw err;
    }
  }

  async renegotiateOffer() {
    if (!this.peerConnection || !this.signalingChannel || !this.activeExamId || !this.activeStudentId) return;
    try {
      const offer = await this.peerConnection.createOffer({
        offerToReceiveAudio: false,
        offerToReceiveVideo: false,
      });
      await this.peerConnection.setLocalDescription(offer);

      this.signalingChannel.postMessage({
        type: 'offer',
        examId: this.activeExamId,
        studentId: this.activeStudentId,
        sdp: offer,
      });
    } catch (err) {
      console.warn('Failed to dispatch screen share offer:', err);
    }
  }

  /**
   * Stop active screen sharing.
   */
  stopCapture() {
    if (this.localStream) {
      this.localStream.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {}
      });
      this.localStream = null;
    }

    if (this.signalingChannel) {
      if (this.activeExamId && this.activeStudentId) {
        try {
          this.signalingChannel.postMessage({
            type: 'stopped',
            examId: this.activeExamId,
            studentId: this.activeStudentId,
          });
        } catch {}
      }
      try {
        this.signalingChannel.close();
      } catch {}
      this.signalingChannel = null;
    }

    if (this.peerConnection) {
      try {
        this.peerConnection.close();
      } catch {}
      this.peerConnection = null;
    }

    this.activeExamId = null;
    this.activeStudentId = null;
    this.pendingCandidates = [];
  }

  /**
   * Teacher Screen Receiver Helper
   * Subscribes to live screen stream of a student in the designated examination.
   */
  subscribeToStudentScreen(examId, targetStudentId, { onStream, onStatusChange }) {
    const channelName = `exam_screen_stream_${examId}`;
    let channel = new BroadcastChannel(channelName);
    let peerConn = null;
    let isSubscribed = true;
    let pendingTeacherCandidates = [];

    const cleanup = () => {
      isSubscribed = false;
      if (peerConn) {
        try {
          peerConn.close();
        } catch {}
        peerConn = null;
      }
      if (channel) {
        try {
          channel.close();
        } catch {}
        channel = null;
      }
      pendingTeacherCandidates = [];
    };

    const handleOffer = async (sdp, sId) => {
      if (!isSubscribed) return;
      if (targetStudentId && sId !== targetStudentId) return;

      if (peerConn) {
        try {
          peerConn.close();
        } catch {}
      }

      peerConn = new RTCPeerConnection(RTC_CONFIG);
      pendingTeacherCandidates = [];

      peerConn.ontrack = (event) => {
        if (!isSubscribed) return;
        if (event.streams && event.streams[0]) {
          if (onStream) onStream(event.streams[0], sId);
          if (onStatusChange) onStatusChange('active', sId);
        }
      };

      peerConn.onicecandidate = (event) => {
        if (event.candidate && channel && isSubscribed) {
          try {
            channel.postMessage({
              type: 'teacher_ice',
              examId,
              studentId: sId,
              candidate: event.candidate,
            });
          } catch {}
        }
      };

      try {
        await peerConn.setRemoteDescription(new RTCSessionDescription(sdp));

        // Flush any buffered student ICE candidates
        if (pendingTeacherCandidates.length > 0) {
          for (const cand of pendingTeacherCandidates) {
            try {
              await peerConn.addIceCandidate(new RTCIceCandidate(cand));
            } catch {}
          }
          pendingTeacherCandidates = [];
        }

        const answer = await peerConn.createAnswer();
        await peerConn.setLocalDescription(answer);

        if (channel && isSubscribed) {
          channel.postMessage({
            type: 'answer',
            examId,
            studentId: sId,
            sdp: answer,
          });
        }
      } catch (err) {
        console.warn('Teacher failed to handle screen offer:', err);
      }
    };

    channel.onmessage = (event) => {
      if (!isSubscribed) return;
      const msg = event.data;
      if (!msg || msg.examId !== examId) return;

      if (msg.type === 'offer') {
        handleOffer(msg.sdp, msg.studentId);
      } else if (msg.type === 'ice_candidate') {
        if (peerConn && peerConn.remoteDescription && (!targetStudentId || msg.studentId === targetStudentId)) {
          try {
            peerConn.addIceCandidate(new RTCIceCandidate(msg.candidate));
          } catch {}
        } else if (!targetStudentId || msg.studentId === targetStudentId) {
          pendingTeacherCandidates.push(msg.candidate);
        }
      } else if (msg.type === 'stopped') {
        if (!targetStudentId || msg.studentId === targetStudentId) {
          if (onStatusChange) onStatusChange('stopped', msg.studentId);
        }
      }
    };

    // Request active student to send an offer if they are already sharing
    try {
      channel.postMessage({
        type: 'request_offer',
        examId,
        studentId: targetStudentId,
      });
    } catch {}

    return cleanup;
  }
}

export const screenShareService = new ScreenShareManager();
export default screenShareService;
