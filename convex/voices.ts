const previews = "https://storage.googleapis.com/eleven-public-prod";

export const VOICES = [
  { voiceId: "ioD8jTuJoCb3io8JOytG", name: "Javiera", accent: "Chile", language: "es", preview: `${previews}/database/workspace/5973647948524b528ce73b3eff42e806/voices/ioD8jTuJoCb3io8JOytG/e06bbd6c-4ca1-427a-967e-be949a72e05d.mp3` },
  { voiceId: "vsZteLIJLQO7A9Tx7enX", name: "Matías", accent: "Chile", language: "es", preview: `${previews}/database/workspace/0c381cc864404970867ce30c40595454/voices/vsZteLIJLQO7A9Tx7enX/7IzUntJn0GWWmBZ497ei.mp3` },
  { voiceId: "CFNUvNr80GexCH1pyfTY", name: "Elomi", accent: "Mexico", language: "es", preview: `${previews}/database/workspace/f16f6d5eb1974ebebbf272d4b2160a6a/voices/CFNUvNr80GexCH1pyfTY/j9VyrxI2HyEUIpdTXdop.mp3` },
  { voiceId: "id7LQ3n0ft94moeTT1ER", name: "David", accent: "Latin America", language: "es", preview: `${previews}/database/workspace/6475f4b51a5f41aaabb3c3c484bed507/voices/id7LQ3n0ft94moeTT1ER/qkINiCiP5pqvCx5HKr7d.mp3` },
  { voiceId: "hpp4J3VqNfWAUOO0d1Us", name: "Bella", accent: "United States", language: "en", preview: `${previews}/premade/voices/hpp4J3VqNfWAUOO0d1Us/dab0f5ba-3aa4-48a8-9fad-f138fea1126d.mp3` },
  { voiceId: "W78pxv1enhu0qj6t6IaC", name: "Adam", accent: "Canada", language: "en", preview: `${previews}/database/workspace/5f7fbdfdcf2c40578d8e08f2f24d0a72/voices/W78pxv1enhu0qj6t6IaC/6acadddf-9ac7-4057-8639-933dffe70865.mp3` },
];

/** The first voice in the list when the event has none yet. */
export const voiceOf = (event: { voiceId?: string }) => VOICES.find((v) => v.voiceId === event.voiceId) ?? VOICES[0];
