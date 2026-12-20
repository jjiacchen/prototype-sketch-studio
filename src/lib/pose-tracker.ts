// Browser-only body tracking, the same MediaPipe library the air-orchestra prototype uses.
// Load it from an event handler; frames are analysed on the device and never sent anywhere.
const WASM_URL = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/wasm";
const MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task";

export type PoseTracker = {
  detect: (video: HTMLVideoElement, time: number) => { x: number; y: number; visibility?: number }[] | null;
  close: () => void;
};

export async function createPoseTracker(): Promise<PoseTracker> {
  const { FilesetResolver, PoseLandmarker } = await import("@mediapipe/tasks-vision");
  const fileset = await FilesetResolver.forVisionTasks(WASM_URL);
  const create = (delegate: "GPU" | "CPU") =>
    PoseLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: MODEL_URL, delegate },
      runningMode: "VIDEO",
      numPoses: 1,
    });
  let landmarker;
  try {
    landmarker = await create("GPU");
  } catch {
    landmarker = await create("CPU");
  }
  return {
    detect: (video, time) => landmarker.detectForVideo(video, time).landmarks[0] ?? null,
    close: () => landmarker.close(),
  };
}
