const languageSelect = document.getElementById("language");
const startBtn = document.getElementById("startBtn");
const stopBtn = document.getElementById("stopBtn");
const speechText = document.getElementById("speechText");
const uploadBtn = document.getElementById("uploadBtn");
const audioFileInput = document.getElementById("audioFile");
const audioText = document.getElementById("audioText");

let recognition;
if ("webkitSpeechRecognition" in window || "SpeechRecognition" in window) {
  const SpeechRecognition =
    window.SpeechRecognition || window.webkitSpeechRecognition;
  recognition = new SpeechRecognition();
  recognition.continuous = true;
  recognition.interimResults = true;

  startBtn.onclick = () => {
    speechText.textContent = "Listening...";
    recognition.lang = languageSelect.value;
    recognition.start();
  };

  stopBtn.onclick = () => {
    recognition.stop();
    speechText.textContent += "\nStopped.";
  };

  recognition.onresult = (event) => {
    let transcript = "";
    for (let i = event.resultIndex; i < event.results.length; i++) {
      transcript += event.results[i][0].transcript;
    }
    speechText.textContent = transcript;
  };
}

uploadBtn.onclick = async () => {
  const file = audioFileInput.files[0];
  if (!file) {
    audioText.textContent = "Please select a file.";
    return;
  }

  const formData = new FormData();
  formData.append("audio", file);
  formData.append("language", languageSelect.value);

  audioText.textContent = "Transcribing...";

  const response = await fetch("http://localhost:5000/transcribe", {
    method: "POST",
    body: formData,
  });

  const data = await response.json();
  if (data.text) {
    audioText.textContent = data.text;
  } else {
    audioText.textContent = "Transcription failed.";
  }
};
