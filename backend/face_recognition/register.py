
import sqlite3
import time

import cv2
import numpy as np

from recognize import (
    DATABASE_PATH,
    create_face_models,
    normalize_embedding
)


# --------------------------------------------------
# SETTINGS
# --------------------------------------------------

TOTAL_SAMPLES = 10
CAPTURE_INTERVAL = 4.0


# --------------------------------------------------
# INITIALIZATION
# --------------------------------------------------

name = input("Enter employee name: ").strip()

if not name:
    print("Employee name cannot be empty.")
    raise SystemExit

detector, recognizer = create_face_models()

DATABASE_PATH.parent.mkdir(
    parents=True,
    exist_ok=True
)

conn = sqlite3.connect(DATABASE_PATH)

cursor = conn.cursor()

cursor.execute("""
    CREATE TABLE IF NOT EXISTS employees (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        embedding BLOB NOT NULL
    )
""")

conn.commit()


# --------------------------------------------------
# CAMERA
# --------------------------------------------------

cap = cv2.VideoCapture(0)

if not cap.isOpened():

    print("Cannot open camera.")

    conn.close()

    raise SystemExit


# --------------------------------------------------
# REGISTRATION
# --------------------------------------------------

embeddings = []

last_capture_time = time.time()

print("\nFace registration started.")
print("Position your face in front of the camera.")
print("Press Q to cancel.\n")


try:

    while True:

        ret, frame = cap.read()

        if not ret:
            print("Unable to read camera frame.")
            break

        height, width = frame.shape[:2]

        detector.setInputSize((width, height))

        _, faces = detector.detect(frame)

        current_time = time.time()

        face_detected = (
            faces is not None and len(faces) == 1
        )

        if face_detected:

            face = faces[0]

            x, y, w, h = face[:4].astype(int)

            cv2.rectangle(
                frame,
                (x, y),
                (x + w, y + h),
                (0, 255, 0),
                2
            )

            # --------------------------------------
            # CAPTURE EMBEDDING
            # --------------------------------------

            if (
                len(embeddings) < TOTAL_SAMPLES
                and current_time - last_capture_time >= CAPTURE_INTERVAL
            ):

                aligned_face = recognizer.alignCrop(
                    frame,
                    face
                )

                embedding = recognizer.feature(
                    aligned_face
                )

                embedding = normalize_embedding(
                    embedding
                )

                embeddings.append(embedding)

                # FIX: Update the correct timer variable
                last_capture_time = current_time

                print(
                    f"Captured sample {len(embeddings)}/{TOTAL_SAMPLES}"
                )

            remaining = max(
                0,
                CAPTURE_INTERVAL - (
                    current_time - last_capture_time
                )
            )

            cv2.putText(
                frame,
                "Face detected",
                (20, 40),
                cv2.FONT_HERSHEY_SIMPLEX,
                0.7,
                (0, 255, 0),
                2
            )

            if len(embeddings) < TOTAL_SAMPLES:

                cv2.putText(
                    frame,
                    f"Next sample in: {remaining:.1f}s",
                    (20, 80),
                    cv2.FONT_HERSHEY_SIMPLEX,
                    0.7,
                    (255, 255, 0),
                    2
                )

        else:

            message = (
                "Multiple faces detected"
                if faces is not None and len(faces) > 1
                else "No face detected"
            )

            cv2.putText(
                frame,
                message,
                (20, 40),
                cv2.FONT_HERSHEY_SIMPLEX,
                0.7,
                (0, 0, 255),
                2
            )

        # ------------------------------------------
        # DISPLAY PROGRESS
        # ------------------------------------------

        cv2.putText(
            frame,
            f"Samples: {len(embeddings)}/{TOTAL_SAMPLES}",
            (20, 120),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.7,
            (0, 255, 0),
            2
        )

        cv2.imshow(
            "Face Registration",
            frame
        )

        # ------------------------------------------
        # FINISH REGISTRATION
        # ------------------------------------------

        if len(embeddings) == TOTAL_SAMPLES:

            average_embedding = np.mean(
                np.vstack(embeddings),
                axis=0
            )

            average_embedding = normalize_embedding(
                average_embedding
            )

            cursor.execute(
                """
                INSERT INTO employees (name, embedding)
                VALUES (?, ?)
                """,
                (
                    name,
                    average_embedding.astype(
                        np.float32
                    ).tobytes()
                )
            )

            conn.commit()

            print(
                f"\nEmployee '{name}' registered successfully!"
            )

            break

        if cv2.waitKey(1) & 0xFF == ord("q"):

            print("\nRegistration cancelled.")

            break

finally:

    cap.release()

    cv2.destroyAllWindows()

    conn.close()
