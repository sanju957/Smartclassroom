"""Tests for Examination Management APIs."""

import sys
import uuid
from pathlib import Path
from bson import ObjectId
import pytest
from fastapi.testclient import TestClient

# Ensure backend root is on sys.path
BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.main import app


def get_authenticated_teacher_client(client: TestClient, teacher_name: str = "Prof. Turing"):
    """Helper to register and login a test teacher, returning auth headers and teacher ID."""
    unique = uuid.uuid4().hex[:8]
    email = f"exam_prof_{unique}@university.edu"
    password = "SecurePassword123!"

    # Register
    reg_res = client.post(
        "/auth/register",
        json={"name": teacher_name, "email": email, "password": password, "role": "teacher"},
    )
    assert reg_res.status_code == 201
    teacher_id = reg_res.json()["id"]

    # Login
    login_res = client.post("/auth/login", json={"email": email, "password": password})
    assert login_res.status_code == 200
    token = login_res.json()["access_token"]

    return {"Authorization": f"Bearer {token}"}, teacher_id


def test_create_exam_success():
    """Verify teacher can create a new examination."""
    with TestClient(app) as client:
        headers, teacher_id = get_authenticated_teacher_client(client, "Prof. Gauss")

        payload = {
            "title": "Mathematics 101 Midterm",
            "duration": 60,
        }
        response = client.post("/exams", json=payload, headers=headers)
        assert response.status_code == 201, response.text
        data = response.json()
        assert data["title"] == "Mathematics 101 Midterm"
        assert data["duration"] == 60
        assert data["status"] == "active"
        assert data["teacher_id"] == teacher_id
        assert "id" in data


def test_create_exam_unauthorized():
    """Verify unauthenticated request cannot create exam."""
    with TestClient(app) as client:
        payload = {"title": "Unauthorized Exam", "duration": 45}
        response = client.post("/exams", json=payload)
        assert response.status_code == 401


def test_list_exams():
    """Verify teacher can list only their own exams."""
    with TestClient(app) as client:
        headers_1, teacher_id_1 = get_authenticated_teacher_client(client, "Prof. Newton")
        headers_2, teacher_id_2 = get_authenticated_teacher_client(client, "Prof. Leibniz")

        # Teacher 1 creates 2 exams
        client.post("/exams", json={"title": "Calculus I", "duration": 90}, headers=headers_1)
        client.post("/exams", json={"title": "Calculus II", "duration": 90}, headers=headers_1)

        # Teacher 2 creates 1 exam
        client.post("/exams", json={"title": "Binary Systems", "duration": 45}, headers=headers_2)

        # Teacher 1 lists exams
        res1 = client.get("/exams", headers=headers_1)
        assert res1.status_code == 200
        exams1 = res1.json()
        assert len(exams1) >= 2
        for ex in exams1:
            assert ex["teacher_id"] == teacher_id_1

        # Teacher 2 lists exams
        res2 = client.get("/exams", headers=headers_2)
        assert res2.status_code == 200
        exams2 = res2.json()
        assert any(ex["title"] == "Binary Systems" for ex in exams2)
        assert all(ex["teacher_id"] == teacher_id_2 for ex in exams2)


def test_get_single_exam():
    """Verify retrieving single exam, ownership verification, and invalid ID handling."""
    with TestClient(app) as client:
        headers_owner, _ = get_authenticated_teacher_client(client, "Prof. Owner")
        headers_other, _ = get_authenticated_teacher_client(client, "Prof. Other")

        # Create exam
        create_res = client.post("/exams", json={"title": "Algorithms 301", "duration": 120}, headers=headers_owner)
        exam_id = create_res.json()["id"]

        # Owner retrieves exam -> 200
        res = client.get(f"/exams/{exam_id}", headers=headers_owner)
        assert res.status_code == 200
        assert res.json()["title"] == "Algorithms 301"

        # Another teacher attempts to retrieve -> 403 Forbidden
        res_forbidden = client.get(f"/exams/{exam_id}", headers=headers_other)
        assert res_forbidden.status_code == 403

        # Non-existent valid ObjectId -> 404 Not Found
        fake_id = str(ObjectId())
        res_not_found = client.get(f"/exams/{fake_id}", headers=headers_owner)
        assert res_not_found.status_code == 404

        # Malformed ID string -> 400 Bad Request
        res_bad_id = client.get("/exams/invalid-object-id", headers=headers_owner)
        assert res_bad_id.status_code == 400


def test_update_exam_status():
    """Verify updating exam status and validation."""
    with TestClient(app) as client:
        headers_owner, _ = get_authenticated_teacher_client(client, "Prof. Tester")
        headers_other, _ = get_authenticated_teacher_client(client, "Prof. Intruder")

        # Create exam with future scheduled_start so it begins in 'scheduled' status
        from datetime import datetime, timedelta, timezone
        future_iso = (datetime.now(timezone.utc) + timedelta(hours=2)).isoformat()
        create_res = client.post(
            "/exams",
            json={"title": "Data Structures", "duration": 60, "scheduled_start": future_iso},
            headers=headers_owner,
        )
        exam_id = create_res.json()["id"]
        assert create_res.json()["status"] == "scheduled"

        # Update status to 'active' -> 200
        res_active = client.patch(f"/exams/{exam_id}/status", json={"status": "active"}, headers=headers_owner)
        assert res_active.status_code == 200
        assert res_active.json()["status"] == "active"

        # Update status to 'completed' -> 200
        res_completed = client.patch(f"/exams/{exam_id}/status", json={"status": "completed"}, headers=headers_owner)
        assert res_completed.status_code == 200
        assert res_completed.json()["status"] == "completed"

        # Invalid status option -> 400 Bad Request
        res_invalid = client.patch(f"/exams/{exam_id}/status", json={"status": "flying"}, headers=headers_owner)
        assert res_invalid.status_code == 400
        assert "invalid status" in res_invalid.json()["detail"].lower()

        # Another teacher attempts to update -> 403 Forbidden
        res_forbidden = client.patch(f"/exams/{exam_id}/status", json={"status": "cancelled"}, headers=headers_other)
        assert res_forbidden.status_code == 403


def test_exam_code_generation_and_lookup():
    """Verify unique human-friendly exam_code is generated and public code lookup works."""
    import re

    with TestClient(app) as client:
        headers, _ = get_authenticated_teacher_client(client, "Prof. CodeVerifier")

        # 1. Create an exam
        res = client.post("/exams", json={"title": "Computer Networks Final", "duration": 90}, headers=headers)
        assert res.status_code == 201
        data = res.json()
        assert "exam_code" in data
        exam_code = data["exam_code"]
        assert exam_code is not None

        # Format: EG-XXXX (4 uppercase alphanumeric excluding 0, O, 1, I)
        assert re.match(r"^EG-[2-9A-HJ-NP-Z]{4}$", exam_code)

        # 2. Public lookup via GET /exams/code/{exam_code}
        res_lookup = client.get(f"/exams/code/{exam_code}")
        assert res_lookup.status_code == 200
        lookup_data = res_lookup.json()
        assert lookup_data["exam_id"] == data["id"]
        assert lookup_data["exam_code"] == exam_code
        assert lookup_data["title"] == "Computer Networks Final"

        # 3. Case-insensitive lookup (e.g. lowercase)
        res_lower = client.get(f"/exams/code/{exam_code.lower()}")
        assert res_lower.status_code == 200
        assert res_lower.json()["exam_id"] == data["id"]

        # 4. Invalid / non-existent code lookup -> 404
        res_invalid = client.get("/exams/code/EG-NONEXISTENT")
        assert res_invalid.status_code == 404
        assert "invalid exam code" in res_invalid.json()["detail"].lower()


def test_generate_questions_and_answer_key_security():
    """Verify multi-subject question generator, teacher answer key, student stripping, and exam results."""
    with TestClient(app) as client:
        headers_owner, _ = get_authenticated_teacher_client(client, "Prof. PaperSetter")
        headers_other, _ = get_authenticated_teacher_client(client, "Prof. Outsider")

        # 1. Generate Advanced (Conceptual) Linked List questions
        gen_dsa = client.post(
            "/api/exams/generate-questions",
            json={
                "subject": "Data Structures - Linked List",
                "num_questions": 5,
                "difficulty_level": "advanced",
            },
            headers=headers_owner,
        )
        assert gen_dsa.status_code == 200, gen_dsa.text
        dsa_payload = gen_dsa.json()
        assert len(dsa_payload["questions"]) == 5
        for q in dsa_payload["questions"]:
            assert len(q["options"]) == 4
            assert 0 <= q["correct_index"] < 4
            assert q["explanation"]
            assert any(k in q["question"].lower() for k in ("linked", "list", "node", "pointer", "cycle"))

        # 2. Generate engaging_wit Indian History questions
        gen_hist = client.post(
            "/exams/generate-questions",
            json={
                "subject": "Indian History",
                "num_questions": 4,
                "difficulty_level": "engaging_wit",
            },
            headers=headers_owner,
        )
        assert gen_hist.status_code == 200, gen_hist.text
        assert len(gen_hist.json()["questions"]) == 4

        # 3. Create exam with generated questions
        create_res = client.post(
            "/exams",
            json={
                "title": "CS201 Linked Lists Assessment",
                "duration": 45,
                "subject": "Data Structures - Linked List",
                "num_questions": 5,
                "difficulty_level": "advanced",
                "questions": dsa_payload["questions"],
            },
            headers=headers_owner,
        )
        assert create_res.status_code == 201, create_res.text
        exam_data = create_res.json()
        exam_id = exam_data["id"]
        exam_code = exam_data["exam_code"]
        assert exam_data["question_count"] == 5

        # 4. Student endpoints must NOT leak correct_index or explanation
        student_code_res = client.get(f"/exams/code/{exam_code}")
        assert student_code_res.status_code == 200
        for sq in student_code_res.json()["questions"]:
            assert "correct_index" not in sq
            assert "explanation" not in sq

        student_paper_res = client.get(f"/exams/{exam_id}/paper")
        assert student_paper_res.status_code == 200
        assert len(student_paper_res.json()["questions"]) == 5
        for sq in student_paper_res.json()["questions"]:
            assert "correct_index" not in sq
            assert "explanation" not in sq

        # 5. Teacher Answer Key endpoint returns full answers & explanations
        key_res = client.get(f"/api/exams/{exam_id}/answer-key", headers=headers_owner)
        assert key_res.status_code == 200, key_res.text
        key_data = key_res.json()
        assert key_data["total_questions"] == 5
        assert key_data["questions"][0]["correct_letter"] in ("A", "B", "C", "D")
        assert key_data["questions"][0]["explanation"]

        # 6. Cross-teacher answer key access is forbidden
        forbidden_res = client.get(f"/api/exams/{exam_id}/answer-key", headers=headers_other)
        assert forbidden_res.status_code == 403

        # 7. Student submits 3 questions (2 correct, 1 wrong, 2 skipped) and Teacher views results
        c0 = key_data["questions"][0]["correct_index"]
        c1 = key_data["questions"][1]["correct_index"]
        w2 = (key_data["questions"][2]["correct_index"] + 1) % 4

        sub_res = client.post(
            f"/api/exams/{exam_id}/submit",
            json={
                "student_name": "Aarav Mehta",
                "usn": "1RV22CS004",
                "answers": {"0": c0, "1": c1, "2": w2},
            },
        )
        assert sub_res.status_code == 200, sub_res.text
        assert sub_res.json()["attempted_count"] == 3
        assert sub_res.json()["total_questions"] == 5

        results_res = client.get(f"/api/exams/{exam_id}/results", headers=headers_owner)
        assert results_res.status_code == 200, results_res.text
        results_payload = results_res.json()
        assert results_payload["total_questions"] == 5
        assert results_payload["total_students"] == 1
        row = results_payload["results"][0]
        assert row["student_name"] == "Aarav Mehta"
        assert row["usn"] == "1RV22CS004"
        assert row["total_questions"] == 5
        assert row["attempted_count"] == 3
        assert row["correct_count"] == 2
        assert row["wrong_count"] == 1
        assert row["score_percentage"] == 40.0
        assert "submitted_at" in row


def test_strict_subject_topic_isolation():
    """Verify generating 20 questions with separate subject and topic never mixes unrelated domains."""
    with TestClient(app) as client:
        headers_owner, _ = get_authenticated_teacher_client(client, "Prof. DomainStrict")

        # 1. Data Structures + Linked List -> zero History/Science leakage
        res_ll = client.post(
            "/api/exams/generate-questions",
            json={
                "subject": "Data Structures",
                "topic": "Linked List",
                "num_questions": 20,
                "difficulty_level": "intermediate",
            },
            headers=headers_owner,
        )
        assert res_ll.status_code == 200, res_ll.text
        ll_qs = res_ll.json()["questions"]
        assert len(ll_qs) == 20
        forbidden_history_terms = ("gupta", "maurya", "ashoka", "mughal", "harappa", "indus valley", "samudragupta", "french revolution", "chandragupta")
        for q in ll_qs:
            q_lower = q["question"].lower()
            assert not any(term in q_lower for term in forbidden_history_terms), f"Cross-domain leak in Linked List MCQ: {q['question']}"
            assert any(term in q_lower for term in ("linked", "list", "node", "pointer", "cycle", "tail", "head", "array", "stack", "queue", "o("))

        # 2. Indian History + Gupta Empire -> zero CS/DSA/programming leakage
        res_hist = client.post(
            "/api/exams/generate-questions",
            json={
                "subject": "Indian History",
                "topic": "Gupta Empire",
                "num_questions": 12,
                "difficulty_level": "advanced",
            },
            headers=headers_owner,
        )
        assert res_hist.status_code == 200, res_hist.text
        hist_qs = res_hist.json()["questions"]
        assert len(hist_qs) == 12
        forbidden_cs_terms = ("linked list", "pointer", "o(n", "binary tree", "tcp", "deadlock", "mutex", "normalization", "python", "c++")
        for q in hist_qs:
            q_lower = q["question"].lower()
            assert not any(term in q_lower for term in forbidden_cs_terms), f"Cross-domain leak in History MCQ: {q['question']}"

        # 3. Exam creation preserves separate topic cleanly
        create_res = client.post(
            "/exams",
            json={
                "title": "DS Linked List Quiz",
                "duration": 30,
                "subject": "Data Structures",
                "topic": "Linked List",
                "num_questions": 20,
                "difficulty_level": "intermediate",
                "questions": ll_qs,
            },
            headers=headers_owner,
        )
        assert create_res.status_code == 201, create_res.text
        assert create_res.json()["subject"] == "Data Structures"
        assert create_res.json()["topic"] == "Linked List"


def test_scheduled_exam_start_and_delete():
    """Verify scheduled_start gating, teacher Start Now endpoint, past auto-activation, and cascading DELETE."""
    from datetime import datetime, timedelta, timezone

    with TestClient(app) as client:
        headers_owner, _ = get_authenticated_teacher_client(client, "Prof. Scheduler")
        headers_other, _ = get_authenticated_teacher_client(client, "Prof. Intruder")

        # 1. Create exam scheduled 1 hour in the future -> status == 'scheduled'
        future_iso = (datetime.now(timezone.utc) + timedelta(hours=1)).isoformat()
        sched_res = client.post(
            "/exams",
            json={
                "title": "Future Proctored Midterm",
                "duration": 60,
                "scheduled_start": future_iso,
            },
            headers=headers_owner,
        )
        assert sched_res.status_code == 201, sched_res.text
        sched_data = sched_res.json()
        exam_id = sched_data["id"]
        exam_code = sched_data["exam_code"]
        assert sched_data["status"] == "scheduled"
        assert sched_data["scheduled_start"] is not None

        # 2. Student lookup & registration blocked before scheduled_start
        lookup_early = client.get(f"/exams/code/{exam_code}")
        assert lookup_early.status_code == 403
        assert "scheduled to start at" in lookup_early.json()["detail"].lower()

        join_early = client.post(
            "/devices/register",
            json={
                "student_name": "Early Bird",
                "student_identifier": "CS099",
                "device_name": "Chrome",
                "exam_code": exam_code,
            },
        )
        assert join_early.status_code == 403
        assert "scheduled to start at" in join_early.json()["detail"].lower()

        # 3. Other teacher cannot start or delete
        assert client.post(f"/api/exams/{exam_id}/start", headers=headers_other).status_code == 403
        assert client.delete(f"/api/exams/{exam_id}", headers=headers_other).status_code == 403

        # 4. Owner starts exam immediately via POST /api/exams/{id}/start -> status == 'active'
        start_res = client.post(f"/api/exams/{exam_id}/start", headers=headers_owner)
        assert start_res.status_code == 200, start_res.text
        assert start_res.json()["status"] == "active"

        # 5. Student can now join and submit
        join_now = client.post(
            "/devices/register",
            json={
                "student_name": "Ready Student",
                "student_identifier": "CS100",
                "device_name": "Chrome",
                "exam_code": exam_code,
            },
        )
        assert join_now.status_code == 201, join_now.text
        sub_res = client.post(
            f"/api/exams/{exam_id}/submit",
            json={"student_name": "Ready Student", "usn": "CS100", "answers": {}},
        )
        assert sub_res.status_code == 200

        # 6. Past scheduled_start auto-activates on creation/fetch
        past_iso = (datetime.now(timezone.utc) - timedelta(minutes=15)).isoformat()
        past_res = client.post(
            "/exams",
            json={"title": "Already Started Exam", "duration": 45, "scheduled_start": past_iso},
            headers=headers_owner,
        )
        assert past_res.status_code == 201
        assert past_res.json()["status"] == "active"

        # 7. Owner deletes exam & associated records -> 200 and then 404
        del_res = client.delete(f"/api/exams/{exam_id}", headers=headers_owner)
        assert del_res.status_code == 200, del_res.text
        assert del_res.json() == {"status": "deleted", "exam_id": exam_id}
        assert client.get(f"/exams/{exam_id}", headers=headers_owner).status_code == 404
        assert client.get(f"/exams/code/{exam_code}").status_code == 404



