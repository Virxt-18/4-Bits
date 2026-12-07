import os
import sys

# Ensure the project root is on sys.path so `backend.app` resolves on Vercel.
ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from backend.app import app  # noqa: E402, F401
