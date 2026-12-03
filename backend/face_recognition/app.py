
from contextlib import asynccontextmanager
from threading import Lock

import cv2
import numpy as np

from fastapi import FastAPI, File, HTTPException, UploadFile

from recognize import FaceRecognitionEngine


# --------------------------------------------------
# SETTINGS
# --------------------------------------------------

MAX_IMAGE_SIZE = 5 * 1024 * 1024  # 5 MB

ALLOWED_CONTENT_TYPES = {
    "image/jpeg",
    "image/png",
    "image/webp"
}


# --------------------------------------------------
# APPLICATION INITIALIZATION
# --------------------------------------------------

@asynccontextmanager
async def lifespan(app: FastAPI):

    print("Initializing face recognition engine...")

    app.state.engine = FaceRecognitionEngine()

    # Prevent concurrent access to the shared OpenCV models.
    app.state.recognition_lock = Lock()

    print("Face recognition engine initialized.")

    yield

    print("Face recognition service shutting down.")


app = FastAPI(
    title="Door Face Recognition API",
    description="Local face recognition service using YuNet, SFace, and SQLite.",
    version="1.0.0",
    lifespan=lifespan
)


# --------------------------------------------------
# HEALTH CHECK
# --------------------------------------------------

@app.get("/health")
def health_check():

    engine = getattr(app.state, "engine", None)

    if engine is None:
        raise HTTPException(
            status_code=503,
            detail="Recognition engine is not initialized."
        )

    return {
        "status": "online",
        "service": "face-recognition",
        "registered_employees": len(engine.employees)
    }


# --------------------------------------------------
# FACE RECOGNITION
# --------------------------------------------------

@app.post("/recognize")
def recognize_face(file: UploadFile = File(...)):

    # ----------------------------------------------
    # VALIDATE IMAGE TYPE
    # ----------------------------------------------

    if file.content_type not in ALLOWED_CONTENT_TYPES:

        raise HTTPException(
            status_code=415,
            detail="Unsupported image format. Use JPEG, PNG, or WEBP."
        )

    # ----------------------------------------------
    # READ IMAGE
    # ----------------------------------------------

    image_bytes = file.file.read(MAX_IMAGE_SIZE + 1)

    if not image_bytes:

        raise HTTPException(
            status_code=400,
            detail="No image was uploaded."
        )

    if len(image_bytes) > MAX_IMAGE_SIZE:

        raise HTTPException(
            status_code=413,
            detail="Image exceeds the 5 MB limit."
        )

    # ----------------------------------------------
    # DECODE IMAGE
    # ----------------------------------------------

    image_array = np.frombuffer(
        image_bytes,
        dtype=np.uint8
    )

    frame = cv2.imdecode(
        image_array,
        cv2.IMREAD_COLOR
    )

    if frame is None:

        raise HTTPException(
            status_code=400,
            detail="Invalid or unreadable image."
        )

    height, width = frame.shape[:2]

    if width > 4096 or height > 4096:

        raise HTTPException(
            status_code=400,
            detail="Image dimensions are too large."
        )

    # ----------------------------------------------
    # RUN RECOGNITION
    # ----------------------------------------------

    try:

        with app.state.recognition_lock:

            result = app.state.engine.recognize_frame(frame)

    except Exception as error:

        print(f"Recognition error: {error}")

        raise HTTPException(
            status_code=500,
            detail="Face recognition processing failed."
        )

    # ----------------------------------------------
    # RETURN RESULT
    # ----------------------------------------------

    return result


# --------------------------------------------------
# ROOT
# --------------------------------------------------

@app.get("/")
def root():

    return {
        "message": "Door Face Recognition API",
        "status": "running",
        "docs": "/docs"
    }
