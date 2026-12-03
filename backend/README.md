# Backend configuration

## Face recognition and unlock

Set these variables in the backend environment:

```env
FACE_RECOGNITION_URL=http://127.0.0.1:8001
FACE_UNLOCK_ENABLED=false
FACE_UNLOCK_ALLOWED_EMPLOYEE_IDS=233
```

`FACE_RECOGNITION_URL` is the server-side base URL of the FastAPI service.
`FACE_UNLOCK_ALLOWED_EMPLOYEE_IDS` is a comma-separated allowlist of employee
IDs. An empty or missing allowlist denies face-based access. Keep
`FACE_UNLOCK_ENABLED=false` until server-side liveness verification has been
implemented and verified; while disabled, a recognized and allowlisted face
will not publish an MQTT unlock command.
