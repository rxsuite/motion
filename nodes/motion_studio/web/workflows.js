// API-format graphs sent to the engine's /prompt endpoint, plus the prompt presets.
// Presets are plain prompt text: the model interprets them, nothing is guaranteed.

export const CAMERA = {
  "None": "",
  "Dolly in": "the camera slowly dollies in toward the subject",
  "Dolly out": "the camera slowly dollies out, revealing the surroundings",
  "Orbit": "the camera orbits smoothly around the subject",
  "Pan left": "the camera pans left",
  "Pan right": "the camera pans right",
  "Crane up": "the camera cranes up high above the scene",
  "Crash zoom": "a sudden fast crash zoom into the subject",
  "Handheld": "shaky handheld camera, documentary feel",
  "FPV drone": "fast FPV drone shot flying through the scene",
};

export const STYLE = {
  "None": "",
  "Cinematic": "cinematic lighting, anamorphic lens, shallow depth of field, film grain",
  "Noir": "black and white film noir, hard shadows",
  "Golden hour": "warm golden hour sunlight, long shadows",
  "Neon night": "neon-lit night, wet reflective streets",
  "Anime": "hand-drawn anime style",
  "VHS": "1990s VHS camcorder footage",
  "Product": "studio product photography, seamless backdrop, softbox lighting",
};

export const RATIOS = {
  image: { "1:1": [1024, 1024], "3:4": [896, 1152], "4:3": [1152, 896], "16:9": [1344, 768], "9:16": [768, 1344] },
  video: { "16:9": [1280, 704], "9:16": [704, 1280], "1:1": [960, 960] },
};

export const composePrompt = (text, camera, style) =>
  [text.trim(), CAMERA[camera], STYLE[style]].filter(Boolean).join(", ");

export function imageGraph({ model, prompt, negative, width, height, steps, cfg, seed, count }) {
  return {
    ckpt: { class_type: "CheckpointLoaderSimple", inputs: { ckpt_name: model } },
    pos: { class_type: "CLIPTextEncode", inputs: { clip: ["ckpt", 1], text: prompt } },
    neg: { class_type: "CLIPTextEncode", inputs: { clip: ["ckpt", 1], text: negative } },
    latent: { class_type: "EmptyLatentImage", inputs: { width, height, batch_size: count } },
    sample: { class_type: "KSampler", inputs: { model: ["ckpt", 0], positive: ["pos", 0], negative: ["neg", 0], latent_image: ["latent", 0], seed, steps, cfg, sampler_name: "euler", scheduler: "normal", denoise: 1 } },
    decode: { class_type: "VAEDecode", inputs: { samples: ["sample", 0], vae: ["ckpt", 2] } },
    save: { class_type: "SaveImage", inputs: { images: ["decode", 0], filename_prefix: "motion/image" } },
  };
}

// Wan 2.2 TI2V 5B: one model for both text-to-video and image-to-video.
export function videoGraph({ model, textEncoder, vae, prompt, negative, width, height, steps, cfg, seed, seconds, startImage }) {
  const fps = 24;
  const graph = {
    unet: { class_type: "UNETLoader", inputs: { unet_name: model, weight_dtype: "default" } },
    shift: { class_type: "ModelSamplingSD3", inputs: { model: ["unet", 0], shift: 8 } },
    clip: { class_type: "CLIPLoader", inputs: { clip_name: textEncoder, type: "wan" } },
    vae: { class_type: "VAELoader", inputs: { vae_name: vae } },
    pos: { class_type: "CLIPTextEncode", inputs: { clip: ["clip", 0], text: prompt } },
    neg: { class_type: "CLIPTextEncode", inputs: { clip: ["clip", 0], text: negative } },
    latent: { class_type: "Wan22ImageToVideoLatent", inputs: { vae: ["vae", 0], width, height, length: seconds * fps + 1, batch_size: 1 } },
    sample: { class_type: "KSampler", inputs: { model: ["shift", 0], positive: ["pos", 0], negative: ["neg", 0], latent_image: ["latent", 0], seed, steps, cfg, sampler_name: "uni_pc", scheduler: "simple", denoise: 1 } },
    decode: { class_type: "VAEDecode", inputs: { samples: ["sample", 0], vae: ["vae", 0] } },
    video: { class_type: "CreateVideo", inputs: { images: ["decode", 0], fps } },
    save: { class_type: "SaveVideo", inputs: { video: ["video", 0], filename_prefix: "motion/video", format: "auto", codec: "auto" } },
  };
  if (startImage) {
    graph.start = { class_type: "LoadImage", inputs: { image: startImage } };
    graph.latent.inputs.start_image = ["start", 0];
  }
  return graph;
}
