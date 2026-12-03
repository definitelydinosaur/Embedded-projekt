
import cv2

from recognize import FaceRecognitionEngine

engine = FaceRecognitionEngine()

cap = cv2.VideoCapture(0)

if not cap.isOpened():
    raise RuntimeError("Cannot open camera.")

try:

    while True:

        ret, frame = cap.read()

        if not ret:
            break

        result = engine.recognize_frame(frame)

        print(result)

        cv2.imshow("Recognition Test", frame)

        if cv2.waitKey(1) & 0xFF == ord("q"):
            break

finally:

    cap.release()
    cv2.destroyAllWindows()
