"""Serves Motion Studio at /motion on the engine's own server (same origin, no CORS)."""
from pathlib import Path

from aiohttp import web
from server import PromptServer

WEB = Path(__file__).parent / "web"


@PromptServer.instance.routes.get("/motion")
async def motion_index(request):
    return web.FileResponse(WEB / "index.html")


PromptServer.instance.app.add_routes([web.static("/motion/static", WEB)])

NODE_CLASS_MAPPINGS = {}
