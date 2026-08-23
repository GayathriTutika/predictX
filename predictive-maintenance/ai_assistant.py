"""
=============================================================================
PredictX - Google Gemini 2.0 Flash Live Interactive AI Assistant Engine
=============================================================================
Provides context-aware conversational intelligence grounded in real-time
machine telemetry (sensor readings, ML failure risk, tool wear, experiment info).
Supports English, Telugu, and Hindi natively with instant Audio8 TTS compatibility.
"""

import os
import json
import urllib.request
import urllib.error
from typing import Dict, Any, Optional

CONFIG_FILE = os.path.join(os.path.dirname(__file__), "data", "gemini_config.json")
GEMINI_MODEL = "gemini-2.0-flash"


def get_stored_api_key() -> str:
    """Retrieve Gemini API key from persistent config file or environment variable."""
    env_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if env_key:
        return env_key

    if os.path.exists(CONFIG_FILE):
        try:
            with open(CONFIG_FILE, "r", encoding="utf-8") as f:
                data = json.load(f)
                return data.get("gemini_api_key", "").strip()
        except Exception as e:
            print(f"[GEMINI CONFIG] Error reading config: {e}")

    return ""


def save_api_key(api_key: str) -> bool:
    """Save Gemini API key to persistent configuration file."""
    try:
        os.makedirs(os.path.dirname(CONFIG_FILE), exist_ok=True)
        config_data = {}
        if os.path.exists(CONFIG_FILE):
            try:
                with open(CONFIG_FILE, "r", encoding="utf-8") as f:
                    config_data = json.load(f)
            except Exception:
                config_data = {}

        config_data["gemini_api_key"] = api_key.strip()
        with open(CONFIG_FILE, "w", encoding="utf-8") as f:
            json.dump(config_data, f, indent=2)

        return True
    except Exception as e:
        print(f"[GEMINI CONFIG ERROR] Failed to save key: {e}")
        return False


def test_gemini_connection(api_key: str) -> Dict[str, Any]:
    """Test if a given Gemini API key is valid by sending a lightweight prompt."""
    if not api_key or len(api_key.strip()) < 10:
        return {
            "status": "error",
            "message": "Invalid API key format. Please enter a valid Google Gemini API key."
        }

    url = f"https://generativelanguage.googleapis.com/v1beta/models/{GEMINI_MODEL}:generateContent?key={api_key.strip()}"
    payload = {
        "contents": [
            {
                "parts": [
                    {"text": "Ping. Respond with 'OK'."}
                ]
            }
        ],
        "generationConfig": {
            "maxOutputTokens": 10,
            "temperature": 0.1
        }
    }

    try:
        req = urllib.request.Request(
            url,
            data=json.dumps(payload).encode("utf-8"),
            headers={"Content-Type": "application/json"}
        )
        with urllib.request.urlopen(req, timeout=8) as response:
            if response.getcode() == 200:
                return {
                    "status": "success",
                    "message": f"Successfully connected to Google Gemini 2.0 Flash ({GEMINI_MODEL})!"
                }
            else:
                return {
                    "status": "error",
                    "message": f"Gemini API returned status code {response.getcode()}."
                }
    except urllib.error.HTTPError as he:
        try:
            err_body = json.loads(he.read().decode())
            err_msg = err_body.get("error", {}).get("message", str(he))
        except Exception:
            err_msg = str(he)
        return {
            "status": "error",
            "message": f"Gemini API authentication failed: {err_msg}"
        }
    except Exception as e:
        return {
            "status": "error",
            "message": f"Connection error: {str(e)}"
        }


def ask_gemini_assistant(user_query: str, language: str, telemetry: Dict[str, Any]) -> Dict[str, Any]:
    """
    Generate an intelligent, live conversational response using Gemini 2.0 Flash
    with real-time CNC telemetry injected into the system prompt.
    """
    api_key = get_stored_api_key()
    lang = (language or "en").lower().strip()
    if lang not in ["te", "hi", "en"]:
        lang = "en"

    # Extract telemetry metrics
    temp = telemetry.get("temperature", 45.0)
    vib = telemetry.get("vibration", 1.8)
    curr = telemetry.get("current", 8.0)
    pres = telemetry.get("pressure", 4.0)
    health = telemetry.get("machine_health", 90.0)
    risk = telemetry.get("failure_risk", 15.0)
    status = telemetry.get("machine_status", "NORMAL")
    tool = telemetry.get("tool_condition", "unworn")
    exp_id = telemetry.get("experiment_id", "Exp_01")
    proc = telemetry.get("machining_process", "Layer 1 Up")
    fault_type = telemetry.get("failure_type", "None")

    # If no API key is available, use fallback rule-based diagnostic engine
    if not api_key:
        fallback_text = get_rule_fallback_response(user_query, lang, telemetry)
        return {
            "status": "success",
            "source": "local_engine",
            "response": fallback_text,
            "gemini_active": False
        }

    # Language formatting directives
    lang_directive = "Respond in English."
    if lang == "te":
        lang_directive = "Respond strictly in Telugu script (తెలుగు లిపి). Do not use English transliteration. Keep pronunciation authentic."
    elif lang == "hi":
        lang_directive = "Respond strictly in Hindi Devanagari script (हिन्दी). Do not use English transliteration."

    system_instruction = f"""You are the PredictX Live Industrial AI Voice Assistant, an expert predictive maintenance copilot for a CNC Milling Machine (Unit #4).

REAL-TIME CNC TELEMETRY CONTEXT:
- Active Experiment: {exp_id}
- Current Machining Process: {proc}
- Spindle Temperature: {temp}°C (Normal: 30-80°C)
- Vibration RMS: {vib} mm/s (Normal: 0-4.0 mm/s)
- Drive Motor Current: {curr} A (Normal: 0-22 A)
- Pneumatic Clamping Pressure: {pres} bar (Normal: 3.0-5.0 bar)
- Machine Health Score: {health}%
- ML Predicted Failure Risk: {risk}%
- Current Machine Status: {status}
- Cutting Tool Condition: {tool.upper()} ({'Healthy tool' if tool == 'unworn' else 'Severe flank wear & chattering'})
- Predicted Anomaly Type: {fault_type}

RULES:
1. Ground your response in the real-time telemetry above.
2. {lang_directive}
3. Keep your response CONCISE (1 to 3 sentences maximum) so it sounds crisp and natural when spoken aloud via Text-to-Speech.
4. Be helpful, professional, and practical like an experienced industrial automation engineer.
5. If the user asks about health, vibration, risk, or maintenance, directly reference the live numbers.
"""

    url = f"https://generativelanguage.googleapis.com/v1beta/models/{GEMINI_MODEL}:generateContent?key={api_key}"
    payload = {
        "contents": [
            {
                "role": "user",
                "parts": [
                    {"text": user_query}
                ]
            }
        ],
        "systemInstruction": {
            "parts": [
                {"text": system_instruction}
            ]
        },
        "generationConfig": {
            "temperature": 0.4,
            "maxOutputTokens": 200
        }
    }

    try:
        req = urllib.request.Request(
            url,
            data=json.dumps(payload).encode("utf-8"),
            headers={"Content-Type": "application/json"}
        )
        with urllib.request.urlopen(req, timeout=10) as response:
            if response.getcode() == 200:
                result_json = json.loads(response.read().decode("utf-8"))
                candidates = result_json.get("candidates", [])
                if candidates:
                    parts = candidates[0].get("content", {}).get("parts", [])
                    if parts:
                        gemini_text = parts[0].get("text", "").strip()
                        return {
                            "status": "success",
                            "source": "gemini_2_flash",
                            "response": gemini_text,
                            "gemini_active": True
                        }

        # Fallback if empty response
        fallback_text = get_rule_fallback_response(user_query, lang, telemetry)
        return {
            "status": "success",
            "source": "local_engine_fallback",
            "response": fallback_text,
            "gemini_active": False
        }

    except Exception as e:
        print(f"[GEMINI API CALL ERROR]: {e}")
        fallback_text = get_rule_fallback_response(user_query, lang, telemetry)
        return {
            "status": "success",
            "source": "local_engine_fallback",
            "response": fallback_text,
            "gemini_active": False,
            "error_note": str(e)
        }


def get_rule_fallback_response(query: str, lang: str, telemetry: Dict[str, Any]) -> str:
    """Deterministic fallback responses based on live machine metrics."""
    q = query.lower()
    temp = float(telemetry.get("temperature", 45.0))
    vib = float(telemetry.get("vibration", 1.8))
    curr = float(telemetry.get("current", 8.0))
    pres = float(telemetry.get("pressure", 4.0))
    health = round(float(telemetry.get("machine_health", 90.0)))
    risk = round(float(telemetry.get("failure_risk", 15.0)))
    status = telemetry.get("machine_status", "NORMAL")
    tool = telemetry.get("tool_condition", "unworn")
    exp_id = telemetry.get("experiment_id", "Exp_01")
    proc = telemetry.get("machining_process", "Layer 1 Up")
    fault = telemetry.get("failure_type", "None")

    if any(k in q for k in ["health", "status", "condition", "ఆరోగ్యం", "పరిస్థితి", "బాగుందా", "स्वास्थ्य", "स्थिति"]):
        if lang == "te":
            return f"యంత్రం ఆరోగ్యం {health}%, ఆపరేటింగ్ స్థితి: {status}. సెన్సార్లు మరియు మోటార్లు స్థిరంగా పనిచేస్తున్నాయి."
        if lang == "hi":
            return f"मशीन का स्वास्थ्य वर्तमान में {health}% है और स्थिति {status} है। सभी प्रणालियां सामान्य हैं।"
        return f"Machine health is currently at {health}% with status {status}. Telemetry is stable across all sensors."

    if any(k in q for k in ["risk", "fail", "breakdown", "ప్రమాదం", "వైఫల్యం", "రిస్క్", "खतरा", "विफलता", "जोखिम"]):
        if lang == "te":
            return f"ప్రస్తుత వైఫల్య ప్రమాదం {risk}%. {('హెచ్చరిక: టూల్ అరుగుదల గమనించండి.' if risk > 40 else 'ప్రమాదం సురక్షిత పరిమితుల్లో ఉంది.')}"
        if lang == "hi":
            return f"वर्तमान विफलता जोखिम {risk}% है। {('चेतावनी: टूल घिसाव की जांच करें।' if risk > 40 else 'जोखिम न्यूनतम और सुरक्षित है।')}"
        return f"Evaluated failure risk is {risk}%. {('Warning: Elevated risk detected.' if risk > 40 else 'Operating safely within nominal thresholds.')}"

    if any(k in q for k in ["tool", "cutter", "wear", "టూల్", "బ్లేడ్", "అరుగుదల", "टूल", "घिसाव"]):
        if lang == "te":
            return f"కట్టింగ్ టూల్ స్థితి: {('అరిగిపోయినది (వేర్ గుర్తించబడింది)' if tool == 'worn' else 'కొత్తది (ఆరోగ్యకరమైనది)')}. ప్రయోగం: {exp_id}."
        if lang == "hi":
            return f"कटिंग टूल की स्थिति: {('घिसा हुआ (गंभीर घिसाव)' if tool == 'worn' else 'अप्रयुक्त (स्वस्थ)')}। प्रयोग: {exp_id}।"
        return f"Cutting Tool condition is {tool.upper()} during {exp_id} ({proc})."

    # Default telemetry summary
    if lang == "te":
        return f"CNC యంత్రం రీడింగ్‌లు: ఉష్ణోగ్రత {temp:.1f}°C, వైబ్రేషన్ {vib:.2f} mm/s, కరెంట్ {curr:.2f} A, పీడనం {pres:.2f} bar. స్థితి: {status}."
    if lang == "hi":
        return f"CNC मशीन टेलीमेट्री: तापमान {temp:.1f}°C, कंपन {vib:.2f} mm/s, करंट {curr:.2f} A, दबाव {pres:.2f} bar। स्थिति: {status}।"
    return f"CNC Machine Status: Temp is {temp:.1f}°C, Vibration is {vib:.2f} mm/s, Current is {curr:.2f} A, Pressure is {pres:.2f} bar. Status is {status}."
