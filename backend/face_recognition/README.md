# Face Recognition Attendance System

A lightweight **Face Recognition Attendance System** built with **Python**, **OpenCV**, **YuNet**, **SFace**, and **MediaPipe**. The system provides employee face registration and real-time face recognition with **blink-based anti-spoofing**.

## Features

- Face registration using facial embeddings
- Real-time face recognition
- Blink detection for basic anti-spoofing
- SQLite database for storing facial embeddings
- Lightweight and suitable for local deployment

---

## Tech Stack

- Python 3.11
- OpenCV (opencv-contrib-python)
- MediaPipe
- NumPy
- SQLite3

---

## Project Structure

```
FaceRecognition/
│
├── database/
│   ├── employees.db
│   ├── init_db.py
│   ├── clear_db.py
│   └── view_db.py
│
├── models/
│   ├── face_detection_yunet_2023mar.onnx
│   └── face_recognition_sface_2021dec.onnx
│
├── register.py      # Registers employee face embeddings
├── recognize.py     # Main application (recognition + blink detection)
├── blink.py         # Blink detection functions
├── requirements.txt
└── README.md
```

---

## Installation

Clone the repository and install the required packages:

```bash
git clone <repository-url>
cd FaceRecognition

python -m venv .venv
.venv\Scripts\activate

pip install -r requirements.txt
```

Initialize the database:

```bash
python database/init_db.py
```

---

## Usage

### Register an Employee

Registers a new employee by capturing facial data and storing the generated facial embedding in the SQLite database.

```bash
python register.py
```

### Start Face Recognition

Runs the main application that performs:

- Face detection (YuNet)
- Face recognition (SFace)
- Blink detection (MediaPipe)
- Identity verification

```bash
python recognize.py
```

---

## Models

- **YuNet** – Face Detection
- **SFace** – Face Recognition
- **MediaPipe Face Mesh** – Blink Detection

---

## Notes

- Python **3.11** is recommended for compatibility with OpenCV and MediaPipe.
- Ensure the ONNX models are placed inside the `models/` directory before running the project.
- Blink detection is used as a basic liveness check before confirming a recognized face.

---

