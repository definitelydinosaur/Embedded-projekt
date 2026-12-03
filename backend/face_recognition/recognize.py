
from pathlib import Path
import sqlite3

import cv2
import numpy as np


# --------------------------------------------------
# PATHS AND SETTINGS
# --------------------------------------------------

BASE_DIR = Path(__file__).resolve().parent

MODEL_DIR = BASE_DIR / "models"
DATABASE_PATH = BASE_DIR / "database" / "employees.db"

YUNET_MODEL = MODEL_DIR / "face_detection_yunet_2023mar.onnx"
SFACE_MODEL = MODEL_DIR / "face_recognition_sface_2021dec.onnx"

DEFAULT_THRESHOLD = 0.45


# --------------------------------------------------
# SHARED UTILITIES
# --------------------------------------------------

def normalize_embedding(embedding):
    """
    Normalize an SFace embedding to unit length.
    """

    embedding = np.asarray(
        embedding,
        dtype=np.float32
    ).reshape(1, -1)

    norm = np.linalg.norm(embedding)

    if norm <= 1e-12:
        raise ValueError("Invalid face embedding: zero norm.")

    return embedding / norm


def create_face_models():
    """
    Initialize YuNet and SFace models.
    """

    if not YUNET_MODEL.exists():
        raise FileNotFoundError(
            f"YuNet model not found: {YUNET_MODEL}"
        )

    if not SFACE_MODEL.exists():
        raise FileNotFoundError(
            f"SFace model not found: {SFACE_MODEL}"
        )

    detector = cv2.FaceDetectorYN.create(
        str(YUNET_MODEL),
        "",
        (320, 320)
    )

    recognizer = cv2.FaceRecognizerSF.create(
        str(SFACE_MODEL),
        ""
    )

    return detector, recognizer


# --------------------------------------------------
# FACE RECOGNITION ENGINE
# --------------------------------------------------

class FaceRecognitionEngine:

    def __init__(self, threshold=DEFAULT_THRESHOLD):

        self.threshold = threshold

        self.detector, self.recognizer = create_face_models()

        self.employees = []

        self.load_employees()

    # ----------------------------------------------
    # LOAD REGISTERED EMPLOYEES
    # ----------------------------------------------

    def load_employees(self):

        if not DATABASE_PATH.exists():
            raise FileNotFoundError(
                f"Employee database not found: {DATABASE_PATH}"
            )

        conn = sqlite3.connect(DATABASE_PATH)

        try:
            cursor = conn.cursor()

            cursor.execute(
                "SELECT id, name, embedding FROM employees"
            )

            rows = cursor.fetchall()

            for emp_id, name, blob in rows:

                embedding = np.frombuffer(
                    blob,
                    dtype=np.float32
                )

                embedding = normalize_embedding(embedding)

                self.employees.append({
                    "id": emp_id,
                    "name": name,
                    "embedding": embedding
                })

        finally:
            conn.close()

        print(
            f"Loaded {len(self.employees)} registered employees."
        )

    # ----------------------------------------------
    # RECOGNIZE A FACE FROM AN IMAGE
    # ----------------------------------------------

    def recognize_frame(self, frame):

        if frame is None or frame.size == 0:
            raise ValueError("Invalid image frame.")

        height, width = frame.shape[:2]

        self.detector.setInputSize((width, height))

        _, faces = self.detector.detect(frame)

        if faces is None or len(faces) == 0:

            return {
                "status": "no_face",
                "message": "No face detected."
            }

        if len(faces) > 1:

            return {
                "status": "multiple_faces",
                "message": "Only one face should be visible."
            }

        face = faces[0]

        aligned_face = self.recognizer.alignCrop(
            frame,
            face
        )

        live_embedding = self.recognizer.feature(
            aligned_face
        )

        live_embedding = normalize_embedding(
            live_embedding
        )

        best_employee = None
        best_score = -1.0

        # ------------------------------------------
        # COMPARE AGAINST REGISTERED EMPLOYEES
        # ------------------------------------------

        for employee in self.employees:

            score = self.recognizer.match(
                live_embedding,
                employee["embedding"],
                cv2.FaceRecognizerSF_FR_COSINE
            )

            score = float(score)

            if score > best_score:

                best_score = score
                best_employee = employee

        if best_employee is None:

            return {
                "status": "unknown",
                "message": "No registered employees available."
            }

        # ------------------------------------------
        # CHECK RECOGNITION THRESHOLD
        # ------------------------------------------

        if best_score >= self.threshold:

            return {
                "status": "recognized",
                "employee_id": best_employee["id"],
                "name": best_employee["name"],
                "score": best_score
            }

        return {
            "status": "unknown",
            "message": "Face not recognized.",
            "score": best_score
        }
