from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def root():
    return {"message": "Piano API is running"}


@app.get("/api/notes")
def get_notes():
    return {
        "notes": [
            "C",
            "D",
            "E",
            "F",
            "G",
            "A",
            "B"
        ]
    }