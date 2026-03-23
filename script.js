// Simply Savvy assistant functionality
//
// This script coordinates camera access, image capture, OpenAI API communication
// and basic UI updates.  It is written in vanilla JavaScript to keep
// dependencies minimal and to be easy to understand.  The page requires a
// secure context (HTTPS, localhost or file://) to access the camera as per
// the getUserMedia specification【214515689156580†L186-L326】.

document.addEventListener('DOMContentLoaded', () => {
  const startBtn = document.getElementById('startBtn');
  const assistantSection = document.getElementById('assistant');
  const video = document.getElementById('video');
  const canvas = document.getElementById('canvas');
  const captureBtn = document.getElementById('captureBtn');
  const messagesDiv = document.getElementById('messages');
  const apiKeyInput = document.getElementById('apiKey');
  const userInput = document.getElementById('userInput');
  const sendBtn = document.getElementById('sendBtn');

  let stream;
  let capturedImageData = null;

  // Start the assistant: show assistant section and request camera
  startBtn.addEventListener('click', async () => {
    // Hide the intro section so the page focuses on the assistant UI
    const introSection = document.getElementById('intro');
    if (introSection) introSection.classList.add('hidden');
    assistantSection.classList.remove('hidden');
    try {
      await startCamera();
    } catch (err) {
      alert(err.message);
    }
  });

  /**
   * Starts the device camera using getUserMedia.  This API only works
   * when the page is loaded in a secure context (HTTPS or localhost).  If
   * access is denied or unavailable, an error will be thrown.  See MDN for
   * details on the privacy and security requirements【214515689156580†L186-L326】.
   */
  async function startCamera() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('Camera access is not supported in this browser.');
    }
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false
      });
      video.srcObject = stream;
    } catch (err) {
      // Provide a user-friendly message
      if (err.name === 'NotAllowedError') {
        throw new Error('Camera access was denied. Please allow camera access and try again.');
      } else if (err.name === 'NotFoundError') {
        throw new Error('No camera device found.');
      }
      throw err;
    }
  }

  // Capture a still image from the video stream
  captureBtn.addEventListener('click', () => {
    if (!stream) return;
    const context = canvas.getContext('2d');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    capturedImageData = canvas.toDataURL('image/png');
    canvas.classList.remove('hidden');
  });

  // Send the question to the OpenAI API and display the response
  sendBtn.addEventListener('click', async () => {
    const apiKey = apiKeyInput.value.trim();
    const question = userInput.value.trim();
    if (!apiKey) {
      alert('Please enter your OpenAI API key.');
      return;
    }
    if (!question) {
      alert('Please enter a question or description of what you need help with.');
      return;
    }
    // Display the user’s question in the chat
    addMessage('user', question);
    sendBtn.disabled = true;
    try {
      const deviceInfo = navigator.userAgent;
      // Construct messages array: a system prompt defining the assistant’s
      // behaviour and a user message that includes the device info and the
      // question.  If an image was captured, append a note about it.  When
      // sending to the API, we follow the example provided in Builder.io’s
      // guide on making POST requests to OpenAI【536259340958414†L260-L294】.
      const messages = [
        {
          role: 'system',
          content:
            'You are a helpful assistant that provides clear, step-by-step instructions to help users set up and troubleshoot their technology devices. Speak in simple language and consider the user may be a beginner.',
        },
        {
          role: 'user',
          content: `The user is using a device with the following user agent: ${deviceInfo}. They ask: ${question}`,
        },
      ];
      if (capturedImageData) {
        // For GPT‑4o or GPT‑4 Vision API, the image would be included as an
        // additional message.  Here we simply include a note in the text.  
        messages.push({
          role: 'user',
          content: 'Attached is a photo of the device.',
        });
      }
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: 'gpt-3.5-turbo',
          messages,
        }),
      });
      if (!response.ok) {
        throw new Error(`OpenAI API error: ${response.status}`);
      }
      const data = await response.json();
      const reply = data.choices?.[0]?.message?.content?.trim() || 'No response';
      addMessage('assistant', reply);
      speak(reply);
    } catch (err) {
      addMessage('assistant', `An error occurred: ${err.message}`);
    } finally {
      sendBtn.disabled = false;
    }
  });

  /**
   * Appends a message to the chat area.  User messages are styled
   * differently from assistant messages using CSS classes.
   * @param {'user' | 'assistant'} role
   * @param {string} text
   */
  function addMessage(role, text) {
    const msg = document.createElement('p');
    msg.className = role;
    msg.textContent = text;
    messagesDiv.appendChild(msg);
    messagesDiv.scrollTop = messagesDiv.scrollHeight;
  }

  /**
   * Use the Web Speech API to read out the assistant’s response aloud.  If
   * speech synthesis isn’t supported, this function fails silently.
   * @param {string} text
   */
  function speak(text) {
    if ('speechSynthesis' in window) {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'en-US';
      speechSynthesis.speak(utterance);
    }
  }
});