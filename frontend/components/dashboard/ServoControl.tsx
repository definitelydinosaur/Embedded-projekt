
import type { CSSProperties, FormEvent } from "react";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";

const BACKEND_URL =
  process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:3001";

type FaceResultState =
  | "idle"
  | "camera-denied"
  | "camera-error"
  | "recognizing"
  | "unknown"
  | "no-face"
  | "multiple-faces"
  | "not-authorized"
  | "liveness-required"
  | "success"
  | "server-error";

type FaceResult = {
  state: FaceResultState;
  message: string;
  employee?: {
    name: string;
    score: number;
  };
};

type ServoControlProps = {
  position: number;
  onPositionChange: (position: number) => void;
  onUnlock: (passcode: string) => Promise<boolean>;
  unlockPending: boolean;
  unlockMessage: string;
  unlockError: string;
};

export function ServoControl({
  position,
  onPositionChange,
  onUnlock,
  unlockPending,
  unlockMessage,
  unlockError,
}: ServoControlProps) {
  const [passcode, setPasscode] = useState("");
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [faceResult, setFaceResult] = useState<FaceResult>({
    state: "idle",
    message: "",
  });
  const videoRef = useRef<HTMLVideoElement>(null);
  const recognitionPendingRef = useRef(false);
  const mountedRef = useRef(false);

  const positionLabel =
    position === 0 ? "Closed" : position === 90 ? "Open" : "Moving";

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!cameraStream || !videoRef.current) {
      return;
    }

    videoRef.current.srcObject = cameraStream;
    void videoRef.current.play().catch(() => {
      if (mountedRef.current) {
        setFaceResult({
          state: "camera-error",
          message: "Unable to start the camera preview.",
        });
      }
    });

    return () => {
      cameraStream.getTracks().forEach((track) => track.stop());
    };
  }, [cameraStream]);

  function appendDigit(digit: string) {
    setPasscode((current) =>
      current.length < 6 ? `${current}${digit}` : current,
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (passcode.length !== 6 || unlockPending) {
      return;
    }

    const success = await onUnlock(passcode);

    if (success) {
      setPasscode("");
    }
  }

  async function toggleCamera() {
    if (cameraOpen) {
      cameraStream?.getTracks().forEach((track) => track.stop());
      setCameraStream(null);
      setCameraOpen(false);
      return;
    }

    setFaceResult({ state: "idle", message: "" });

    if (!navigator.mediaDevices?.getUserMedia) {
      setFaceResult({
        state: "camera-error",
        message: "Camera access is not available in this browser.",
      });
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: { ideal: "user" },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
      });

      if (!mountedRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }

      setCameraStream(stream);
      setCameraOpen(true);
      setFaceResult({
        state: "idle",
        message: "Camera ready. Position one face in view, then capture.",
      });
    } catch (error) {
      const permissionDenied =
        error instanceof DOMException &&
        (error.name === "NotAllowedError" ||
          error.name === "PermissionDeniedError");

      setFaceResult({
        state: permissionDenied ? "camera-denied" : "camera-error",
        message: permissionDenied
          ? "Camera permission was denied. Allow camera access in your browser settings and try again."
          : "Unable to access the camera. Check that it is connected and not being used by another app.",
      });
    }
  }

  async function captureAndRecognize() {
    if (recognitionPendingRef.current) {
      return;
    }

    const video = videoRef.current;

    if (!video || video.videoWidth === 0 || video.videoHeight === 0) {
      setFaceResult({
        state: "camera-error",
        message: "Wait for the camera preview before capturing an image.",
      });
      return;
    }

    recognitionPendingRef.current = true;
    setFaceResult({
      state: "recognizing",
      message: "Recognizing face...",
    });

    try {
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;

      const context = canvas.getContext("2d");
      if (!context) {
        throw new Error("Unable to capture an image from the camera.");
      }

      context.drawImage(video, 0, 0, canvas.width, canvas.height);

      const image = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (blob) => {
            if (blob) {
              resolve(blob);
            } else {
              reject(new Error("Unable to encode the camera image."));
            }
          },
          "image/jpeg",
          0.9,
        );
      });

      const formData = new FormData();
      formData.append("file", image, "capture.jpg");

      const response = await fetch(
        `${BACKEND_URL}/api/door/unlock/face`,
        {
          method: "POST",
          body: formData,
        },
      );
      const payload: unknown = await response.json();

      if (
        typeof payload !== "object" ||
        payload === null ||
        !("status" in payload)
      ) {
        throw new Error("Face recognition service returned an invalid response.");
      }

      const result = payload as {
        status: unknown;
        message?: unknown;
        error?: unknown;
        employee?: unknown;
      };
      const message =
        typeof result.message === "string" ? result.message : "";
      let employee: FaceResult["employee"];

      if (
        typeof result.employee === "object" &&
        result.employee !== null &&
        "name" in result.employee &&
        "score" in result.employee &&
        typeof result.employee.name === "string" &&
        typeof result.employee.score === "number" &&
        Number.isFinite(result.employee.score)
      ) {
        employee = {
          name: result.employee.name,
          score: result.employee.score,
        };
      }

      if (result.status === "unlocked" && response.ok) {
        setFaceResult({
          state: "success",
          message: message || "Face recognized and door unlocked.",
          employee,
        });
      } else if (result.status === "liveness_required") {
        setFaceResult({
          state: "liveness-required",
          message:
            message ||
            "Liveness verification is required before face-based unlocking.",
          employee,
        });
      } else if (result.status === "not_authorized") {
        setFaceResult({
          state: "not-authorized",
          message: message || "This employee is not authorized.",
          employee,
        });
      } else if (result.status === "unknown") {
        setFaceResult({
          state: "unknown",
          message: message || "Face not recognized.",
        });
      } else if (result.status === "no_face") {
        setFaceResult({
          state: "no-face",
          message: message || "No face detected. Try again.",
        });
      } else if (result.status === "multiple_faces") {
        setFaceResult({
          state: "multiple-faces",
          message: message || "Only one face should be visible.",
        });
      } else {
        setFaceResult({
          state: "server-error",
          message:
            typeof result.error === "string"
              ? result.error
              : "Unable to recognize the face. Please try again.",
        });
      }
    } catch (error) {
      setFaceResult({
        state: "server-error",
        message:
          error instanceof Error
            ? error.message
            : "Unable to recognize the face. Please try again.",
      });
    } finally {
      recognitionPendingRef.current = false;
    }
  }

  const faceResultStyle =
    faceResult.state === "success"
      ? "is-success"
      : faceResult.state === "liveness-required"
        ? "is-notice"
        : faceResult.state === "idle" || faceResult.state === "recognizing"
          ? ""
          : "is-error";

  return (
    <section className="card servo-card" id="controls">
      <div className="card-heading">
        <div className="heading-main">
          <span className="icon-tile">
            <Icon name="sliders" />
          </span>
          <div>
            <p className="eyebrow">Servo 01</p>
            <h2>Servo position</h2>
          </div>
        </div>
        <span className="pill">Position control</span>
      </div>

      <div className="position-readout">
        <div>
          <p className="eyebrow">Current position</p>
          <strong className="degree-value">{position}°</strong>
        </div>
        <span className="position-state">
          <span className="status-dot" />
          {positionLabel}
        </span>
      </div>

      <div className="range-wrap">
        <input
          aria-label="Slide to close the door"
          className="servo-range"
          disabled={position === 0}
          step="90"
          min="0"
          max="90"
          onChange={(event) =>
            onPositionChange(Number(event.target.value))
          }
          style={
            {
              "--range-progress": `${(position / 90) * 100}%`,
            } as CSSProperties
          }
          type="range"
          value={position}
        />
        <div className="range-labels">
          <span>Closed · 0°</span>
          <span>Open · 90°</span>
        </div>
        <p className="muted small">
          Use the passcode keypad to unlock. The slider is available only to close.
        </p>
      </div>

      <form className="passcode-form" onSubmit={handleSubmit}>
        <p className="eyebrow">Enter 6-digit passcode</p>

        <div
          aria-label={`${passcode.length} of 6 digits entered`}
          className="passcode-display"
          role="img"
        >
          {Array.from({ length: 6 }, (_, index) => (
            <span
              aria-hidden="true"
              className={`passcode-digit${
                index < passcode.length ? " is-filled" : ""
              }`}
              key={index}
            />
          ))}
        </div>

        <div
          aria-label="Passcode keypad"
          className="keypad-grid"
          role="group"
        >
          {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map(
            (digit) => (
              <button
                aria-label={`Enter ${digit}`}
                className="keypad-key"
                key={digit}
                onClick={() => appendDigit(digit)}
                type="button"
                disabled={unlockPending}
              >
                {digit}
              </button>
            ),
          )}

          <button
            className="keypad-key keypad-key-utility"
            disabled={passcode.length === 0 || unlockPending}
            onClick={() => setPasscode("")}
            type="button"
          >
            Clear
          </button>

          <button
            aria-label="Enter 0"
            className="keypad-key"
            onClick={() => appendDigit("0")}
            type="button"
            disabled={unlockPending}
          >
            0
          </button>

          <button
            aria-label="Delete last digit"
            className="keypad-key keypad-key-utility"
            disabled={passcode.length === 0 || unlockPending}
            onClick={() =>
              setPasscode((current) => current.slice(0, -1))
            }
            type="button"
          >
            Delete
          </button>
        </div>

        <button
          className="button button-primary"
          disabled={passcode.length !== 6 || unlockPending}
          type="submit"
        >
          {unlockPending ? "Verifying..." : "Unlock"}
        </button>

        {unlockMessage && (
          <p className="muted small" role="status">
            {unlockMessage}
          </p>
        )}

        {unlockError && (
          <p className="page-subtitle" role="alert">
            {unlockError}
          </p>
        )}
      </form>

      <section className="face-unlock" aria-labelledby="face-unlock-title">
        <div>
          <p className="eyebrow">Camera access</p>
          <h3 id="face-unlock-title">Face unlock</h3>
          <p className="muted small">
            Face recognition does not bypass the server-side employee allowlist
            or liveness security gate.
          </p>
        </div>

        <button
          className="button button-secondary face-camera-toggle"
          onClick={toggleCamera}
          type="button"
          aria-expanded={cameraOpen}
        >
          {cameraOpen ? "Close camera" : "Face Unlock"}
        </button>

        {cameraOpen && (
          <div className="face-camera">
            <video
              aria-label="Live camera preview"
              autoPlay
              muted
              playsInline
              ref={videoRef}
            />
            <button
              className="button button-primary"
              disabled={faceResult.state === "recognizing"}
              onClick={captureAndRecognize}
              type="button"
            >
              {faceResult.state === "recognizing"
                ? "Recognizing..."
                : "Capture and Recognize"}
            </button>
          </div>
        )}

        {faceResult.message && (
          <div
            className={`face-result ${faceResultStyle}`}
            role={
              faceResult.state === "camera-denied" ||
              faceResult.state === "camera-error" ||
              faceResult.state === "server-error"
                ? "alert"
                : "status"
            }
          >
            <p>{faceResult.message}</p>
            {faceResult.employee && (
              <p>
                Recognized: {faceResult.employee.name} · score{" "}
                {faceResult.employee.score.toFixed(3)}
              </p>
            )}
          </div>
        )}
      </section>
    </section>
  );
}
