<img src="assets/logo.png" width="96" alt="Motion logo">

# Motion

An open-source, self-hosted image and video studio: type a prompt, pick a camera move and a look, and render on your own hardware.

Motion is a studio interface running on the [ComfyUI](https://github.com/comfy-org/comfyui) engine. It is an independent project, not affiliated with or endorsed by Comfy Org or Higgsfield.

## What it does

- Text to image (any all-in-one checkpoint the engine can load)
- Text to video and image to video (Wan 2.2 TI2V 5B)
- Camera-move and look presets. These are prompt text, so results depend on the model.
- A local gallery (kept in your browser)
- The full node editor stays available at `/`

## Install

Needs Python 3.12, git, and a GPU or Apple Silicon.

```bash
git clone --recurse-submodules https://github.com/rxsuite/motion.git
```

```bash
cd motion && PYTHON=python3.12 ./setup.sh
```

## Models

Model weights are not included and have their own licences.

| Folder | File |
| --- | --- |
| `engine/models/checkpoints` | any SD / SDXL checkpoint (for images) |
| `engine/models/diffusion_models` | `wan2.2_ti2v_5B_fp16.safetensors` |
| `engine/models/text_encoders` | `umt5_xxl_fp8_e4m3fn_scaled.safetensors` |
| `engine/models/vae` | `wan2.2_vae.safetensors` |

The Wan files are published in [Comfy-Org/Wan_2.2_ComfyUI_Repackaged](https://huggingface.co/Comfy-Org/Wan_2.2_ComfyUI_Repackaged).

## Run

```bash
./run.sh
```

Open http://127.0.0.1:8188/motion.

The engine has no login. Do not expose the port to the internet.

## Licence

GPL-3.0, the same as the engine. See [LICENSE](LICENSE) and [NOTICE](NOTICE).
