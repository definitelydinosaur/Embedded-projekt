import cv2
import mediapipe as mp
import math

mp_face_mesh = mp.solutions.face_mesh

face_mesh = mp_face_mesh.FaceMesh(
    max_num_faces=1,
    refine_landmarks=True,
    min_detection_confidence=0.5,
    min_tracking_confidence=0.5
)

LEFT_EYE = [33, 160, 158, 133, 153, 144]

EAR_THRESHOLD = 0.20
CONSECUTIVE_FRAMES = 3

blink_counter = 0
blink_detected = False


def distance(p1, p2):
    return math.sqrt(
        (p1.x - p2.x) ** 2 +
        (p1.y - p2.y) ** 2
    )


def eye_aspect_ratio(landmarks):

    p1 = landmarks[LEFT_EYE[0]]
    p2 = landmarks[LEFT_EYE[1]]
    p3 = landmarks[LEFT_EYE[2]]
    p4 = landmarks[LEFT_EYE[3]]
    p5 = landmarks[LEFT_EYE[4]]
    p6 = landmarks[LEFT_EYE[5]]

    vertical = distance(p2, p6) + distance(p3, p5)
    horizontal = 2 * distance(p1, p4)

    return vertical / horizontal


def detect_blink(frame):

    global blink_counter
    global blink_detected

    rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)

    results = face_mesh.process(rgb)

    if not results.multi_face_landmarks:
        return False

    landmarks = results.multi_face_landmarks[0].landmark

    ear = eye_aspect_ratio(landmarks)

    if ear < EAR_THRESHOLD:

        blink_counter += 1

    else:

        if blink_counter >= CONSECUTIVE_FRAMES:
            blink_detected = True

        blink_counter = 0

    return blink_detected