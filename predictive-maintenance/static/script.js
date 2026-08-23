/**
 * =============================================================================
 * PREDICTX | Client Engine: Multilingual i18n, SPA Navigation,
 * Real-Time Telemetry Streaming, Isolated Experiment Testing, Chart.js Management,
 * Centralized Dynamic Multilingual Alert & Notification System,
 * Hugging Face Whisper STT, Google Gemini 2.0 Flash Live AI Assistant, & Audio8 TTS
 * =============================================================================
 */

// Global Application State
let currentLang = localStorage.getItem("predictx_lang") || "en";
let activeView = "dashboard";
let pollingTimer = null;
let isAudioEnabled = true;
let isRecordingAudio = false;
let availableVoices = [];

// Audio Recording Nodes for Hugging Face Whisper STT
let audioRecordContext = null;
let mediaStream = null;
let scriptProcessorNode = null;
let audioChunks = [];

// Web Audio API Context for generating warning chimes & emergency alarms
let audioCtx = null;

// Anti-Spam State Tracker for Automatic Predictive Alerts
let lastAlertState = {
    status: "NORMAL",
    failure_type: "None",
    risk: 0,
    timestamp: 0
};

// Persistent Buffer of Generated Alert Records (for live multi-language re-rendering)
let alertsHistoryBuffer = [];

// Telemetry & Statistics Buffer (dynamically computed from live stream)
let sensorStats = {
    temp: { min: 999, max: -999, sum: 0, count: 0, peak: -999, lowest: 999, current: 42.6 },
    vib:  { min: 999, max: -999, sum: 0, count: 0, peak: -999, lowest: 999, current: 2.35 },
    curr: { min: 999, max: -999, sum: 0, count: 0, peak: -999, lowest: 999, current: 7.62 },
    pres: { min: 999, max: -999, sum: 0, count: 0, peak: -999, lowest: 999, current: 5.48 }
};

let latestLiveStatus = {
    machine_status: "NORMAL",
    machine_health: 92.0,
    failure_risk: 18.0,
    recommended_action: "Machine operating normally. Continue regular monitoring.",
    failure_type: "None",
    alert_triggered: false,
    experiment_id: "Exp_01",
    machining_process: "Layer 1 Up",
    tool_condition: "unworn",
    clamp_pressure: 4.0,
    feedrate: 6.0,
    temperature: 42.6,
    vibration: 2.35,
    current: 7.62,
    pressure: 4.0,
    row_index: 1,
    total_rows: 211,
    is_completed: false,
    is_paused: false,
    timestamp: ""
};

let telemetryHistory = [];
let voiceSessionHistory = [];

// Chart.js Instances
let overviewChart = null;
let deepTempChart = null;
let deepVibChart = null;
let deepCurrChart = null;
let deepPresChart = null;

// =============================================================================
// MULTILINGUAL TRANSLATION DICTIONARY (English, Telugu, Hindi)
// =============================================================================
const i18n = {
    en: {
        tag_predictive_maint: "PREDICTIVE MAINTENANCE",
        nav_dashboard: "Dashboard",
        nav_sensor_monitor: "Sensor Monitor",
        nav_live_charts: "Live Charts",
        nav_voice_assistant: "Voice Assistant",
        nav_history: "History",
        nav_alerts: "Alerts",
        nav_reports: "Reports",
        nav_settings: "Settings",
        nav_about: "About",
        lbl_system_status: "System Status",
        lbl_all_systems_operational: "All Systems Operational",
        lbl_machine_prefix: "Machine :",
        lbl_live: "LIVE",
        
        // Experiment Controls
        lbl_select_experiment: "SELECT EXPERIMENT:",
        btn_start_test: "START TEST",
        btn_stop_test: "STOP",
        btn_reset_test: "RESET",
        lbl_curr_exp: "Current Experiment:",
        lbl_curr_row: "Current Row:",
        lbl_process: "Process:",
        lbl_tool_cond: "Tool State:",
        lbl_alert_state: "Alert:",
        lbl_test_state: "Test Status:",
        
        // KPI Labels
        lbl_machine_status: "MACHINE STATUS",
        lbl_machine_health: "MACHINE HEALTH",
        lbl_failure_risk: "FAILURE RISK",
        lbl_maintenance_due: "MAINTENANCE DUE",
        unit_days: "Days",
        sub_machine_operating_normally: "Machine is operating normally",
        sub_machine_warning: "Warning: Elevated risk detected",
        sub_machine_critical: "Critical: Imminent component fault",
        sub_health_excellent: "Excellent",
        sub_health_moderate: "Moderate Wear",
        sub_health_critical: "Critical Condition",
        sub_risk_low: "Low Risk",
        sub_risk_medium: "Elevated Risk",
        sub_risk_high: "Severe Failure Risk",
        sub_next_maintenance: "Next maintenance cycle",

        // Sensors
        sensor_temperature: "TEMPERATURE",
        sensor_vibration: "VIBRATION",
        sensor_current: "CURRENT",
        sensor_pressure: "PRESSURE",
        lbl_normal_range: "Normal Range",
        lbl_maint_recommendation: "MAINTENANCE RECOMMENDATION",
        
        // Charts & Tables
        lbl_live_sensor_charts: "LIVE SENSOR CHARTS",
        lbl_recent_sensor_readings: "RECENT SENSOR READINGS",
        legend_temp: "Temperature (°C)",
        legend_vib: "Vibration (mm/s)",
        legend_curr: "Current (A)",
        legend_pres: "Pressure (bar)",
        th_time: "Time",
        th_temp: "Temperature (°C)",
        th_vib: "Vibration (mm/s)",
        th_curr: "Current (A)",
        th_pres: "Pressure (bar)",
        th_timestamp: "Timestamp",
        th_failure_risk: "Failure Risk",
        th_health_score: "Health Score",
        th_status: "Status",
        msg_connecting_telemetry: "Connecting to live telemetry stream...",
        msg_loading_history: "Loading historical telemetry buffer...",

        // Voice Assistant
        lbl_voice_assistant: "VOICE ASSISTANT",
        lbl_open_va_space: "Open Full Hub",
        va_status_ready: "Click microphone to speak...",
        va_status_listening: "Listening with Whisper AI... Click microphone when finished",
        va_status_processing: "Transcribing with Whisper AI (openai/whisper-small)...",
        va_welcome_msg: `"Ask me about machine health, sensor readings, or failure risk."`,
        lbl_try_saying: "Try saying:",
        chip_how_machine: "How is the machine?",
        chip_failure_risk: "What is the failure risk?",
        chip_maint_advice: "Give maintenance advice",
        chip_latest_sensors: "Show latest sensor values",
        chip_temp_query: "What is the temperature?",
        chip_vib_query: "What is the vibration?",
        chip_curr_query: "What is the current?",
        chip_pres_query: "What is the pressure?",
        lbl_powered_by_ai: "Powered by Gemini 2.0 Flash, Whisper STT & Audio8 TTS",

        // Dedicated Voice Assistant Space
        page_voice_title: "Live Interactive AI Voice Assistant (Gemini 2.0 Flash)",
        page_voice_subtitle: "Ask questions using speech (Whisper STT) or text in English, Telugu, or Hindi. Full session conversation history is preserved below.",
        btn_clear_voice_history: "Clear History",
        lbl_speech_engine: "Google Gemini 2.0 Flash + Whisper STT Engine",
        lbl_quick_diagnostics: "Quick Telemetry Queries:",
        lbl_voice_session_history: "Voice & Query History",
        msg_no_voice_history: "No queries asked in this session yet. Speak into the microphone or click a query chip to start!",

        // Alerts Banner
        msg_no_critical_alerts: "No critical alerts. Machine is operating within normal parameters.",

        // Status names
        status_normal: "NORMAL",
        status_warning: "WARNING",
        status_critical: "CRITICAL",

        // Deep Sensor Monitor Page
        page_sensor_monitor_title: "Detailed Industrial Sensor Monitor",
        page_sensor_monitor_subtitle: "Comprehensive real-time telemetry diagnostics, health index, min/max metrics, and operating conditions.",
        lbl_connectivity_ok: "Sensors Connected (4/4)",
        lbl_interval_2s: "Sampling: 2.0s",
        lbl_sensor_health: "Sensor Health",
        lbl_avg_value: "Average Value",
        lbl_peak_max: "Peak (Max)",
        lbl_lowest_min: "Lowest (Min)",
        lbl_samples: "Total Samples",
        lbl_condition: "Condition",
        lbl_nominal_thermal: "Nominal Thermal",
        lbl_bearing_stable: "Bearing Stable",
        lbl_load_nominal: "Load Nominal",
        lbl_fluid_stable: "Fluid Line Stable",

        // Deep Live Charts Page
        page_live_charts_title: "Full-Screen Live Sensor Waveforms & Trend Analytics",
        page_live_charts_subtitle: "High-resolution time-series waveform streaming with threshold boundaries and dynamic statistical bands.",
        chart_temp_title: "Temperature Stream (°C)",
        chart_vib_title: "Vibration Waveform (mm/s)",
        chart_curr_title: "Spindle Motor Current (A)",
        chart_pres_title: "Hydraulic Line Pressure (bar)",
        lbl_current: "Current",
        lbl_avg: "Avg",
        lbl_threshold: "Threshold",

        // History Page
        page_history_title: "Historical Telemetry Stream Logs",
        page_history_subtitle: "Chronological record of sensor packet transmissions with ML predicted risk and condition classifications.",
        opt_all_status: "All Statuses",
        opt_normal_only: "NORMAL Only",
        opt_warning_only: "WARNING Only",
        opt_critical_only: "CRITICAL Only",

        // Alerts Page
        page_alerts_title: "Predictive Maintenance Alerts & Anomaly Center",
        page_alerts_subtitle: "Real-time classification of abnormal mechanical behavior, thermal drifts, and imminent failure warnings in English, Telugu, and Hindi.",
        btn_clear_alerts: "Clear Alert Log",
        alert_sys_initialized: "PredictX AI Diagnostic Engine Active",
        alert_sys_initialized_desc: "Continuous telemetry stream connected. Random Forest ML model monitoring sensor variance.",

        // Reports Page
        page_reports_title: "Asset Health & Reliability Report",
        page_reports_subtitle: "Executive maintenance overview and reliability index for CNC Milling Spindle Unit #4.",
        rep_predicted_uptime: "Predicted Spindle Uptime",
        rep_uptime_desc: "Based on current sensor baseline",
        rep_mtbf: "Estimated MTBF",
        rep_mtbf_desc: "Mean Time Between Failures",
        rep_model_confidence: "ML Model Confidence",
        rep_model_conf_desc: "Random Forest F1-Score: 0.968",
        rep_checklist_title: "Standard Preventive Maintenance Checklist",
        chk_1: "Spindle Bearing Lubrication Inspection (Monthly)",
        chk_2: "Hydraulic Line Pressure Seal Verification (Bi-weekly)",
        chk_3: "Drive Motor Current Draw Calibration (Quarterly)",
        chk_4: "Thermal Heat Sink & Fan Filter Cleaning (Weekly)",

        // Settings Page
        page_settings_title: "Platform Configuration & Simulator Settings",
        page_settings_subtitle: "Adjust streaming speed, Gemini API key, voice speech audio synthesis, and telemetry intervals.",
        set_simulator_speed: "Simulator Stream Speed",
        set_simulator_desc: "Control how rapidly sensor rows from sensor_data.csv are streamed.",
        set_voice_audio: "Voice Assistant Spoken Audio (Audio8 TTS)",
        set_voice_desc: "Enable or disable spoken voice feedback (Text-to-Speech).",

        // About Page
        page_about_title: "About PredictX Industrial AI",
        page_about_subtitle: "Smart Predictive Maintenance Prototype engineered for Smart India Hackathon.",
        about_desc_p1: "PredictX demonstrates end-to-end predictive maintenance for mission-critical industrial assets. By taking time-series historical sensor telemetry, streaming records at authentic intervals, and evaluating them in real time through an ML Random Forest model, maintenance teams obtain actionable insights before catastrophic failures happen."
    },

    te: {
        tag_predictive_maint: "ప్రిడిక్టివ్ మెయింటెనెన్స్",
        nav_dashboard: "డ్యాష్‌బోర్డ్",
        nav_sensor_monitor: "సెన్సార్ మానిటర్",
        nav_live_charts: "లైవ్ చార్ట్‌లు",
        nav_voice_assistant: "వాయిస్ అసిస్టెంట్",
        nav_history: "చరిత్ర (హిస్టరీ)",
        nav_alerts: "హెచ్చరికలు",
        nav_reports: "నివేదికలు",
        nav_settings: "సెట్టింగ్‌లు",
        nav_about: "గురించి",
        lbl_system_status: "సిస్టమ్ స్థితి",
        lbl_all_systems_operational: "అన్ని సిస్టమ్‌లు సాధారణంగా పనిచేస్తున్నాయి",
        lbl_machine_prefix: "యంత్రం :",
        lbl_live: "లైవ్",

        // Experiment Controls
        lbl_select_experiment: "ప్రయోగం ఎంచుకోండి:",
        btn_start_test: "పరీక్ష ప్రారంభించండి",
        btn_stop_test: "ఆపు",
        btn_reset_test: "రీసెట్",
        lbl_curr_exp: "ప్రస్తుత ప్రయోగం:",
        lbl_curr_row: "ప్రస్తుత వరుస:",
        lbl_process: "ప్రక్రియ:",
        lbl_tool_cond: "టూల్ స్థితి:",
        lbl_alert_state: "హెచ్చరిక:",
        lbl_test_state: "పరీక్ష స్థితి:",

        // KPI Labels
        lbl_machine_status: "యంత్రం స్థితి",
        lbl_machine_health: "యంత్ర ఆరోగ్యం",
        lbl_failure_risk: "వైఫల్యం ప్రమాదం",
        lbl_maintenance_due: "నిర్వహణ గడువు",
        unit_days: "రోజులు",
        sub_machine_operating_normally: "యంత్రం సాధారణంగా పనిచేస్తోంది",
        sub_machine_warning: "హెచ్చరిక: అధిక ప్రమాదం గుర్తించబడింది",
        sub_machine_critical: "ప్రమాదకరం: తక్షణ విడిభాగాల లోపం",
        sub_health_excellent: "అద్భుతమైన స్థితి",
        sub_health_moderate: "మితమైన అరుగుదల",
        sub_health_critical: "క్లిష్టమైన పరిస్థితి",
        sub_risk_low: "తక్కువ ప్రమాదం",
        sub_risk_medium: "మధ్యస్థ ప్రమాదం",
        sub_risk_high: "తీవ్రమైన వైఫల్య ప్రమాదం",
        sub_next_maintenance: "తదుపరి నిర్వహణ చక్రం",

        // Sensors
        sensor_temperature: "ఉష్ణోగ్రత",
        sensor_vibration: "వైబ్రేషన్ (కంపం)",
        sensor_current: "కరెంట్ (విద్యుత్)",
        sensor_pressure: "పీడనం (ప్రెజర్)",
        lbl_normal_range: "సాధారణ పరిధి",
        lbl_maint_recommendation: "నిర్వహణ సిఫార్సు",

        // Charts & Tables
        lbl_live_sensor_charts: "లైవ్ సెన్సార్ చార్ట్‌లు",
        lbl_recent_sensor_readings: "ఇటీవలి సెన్సార్ రీడింగ్‌లు",
        legend_temp: "ఉష్ణోగ్రత (°C)",
        legend_vib: "వైబ్రేషన్ (mm/s)",
        legend_curr: "కరెంట్ (A)",
        legend_pres: "పీడనం (bar)",
        th_time: "సమయం",
        th_temp: "ఉష్ణోగ్రత (°C)",
        th_vib: "వైబ్రేషన్ (mm/s)",
        th_curr: "కరెంట్ (A)",
        th_pres: "పీడనం (bar)",
        th_timestamp: "సమయ ముద్ర",
        th_failure_risk: "వైఫల్య ప్రమాదం",
        th_health_score: "ఆరోగ్య స్కోరు",
        th_status: "స్థితి",
        msg_connecting_telemetry: "లైవ్ టెలిమెట్రీ స్ట్రీమ్‌కు కనెక్ట్ అవుతోంది...",
        msg_loading_history: "చారిత్రక టెలిమెట్రీ డేటాను లోడ్ చేస్తోంది...",

        // Voice Assistant
        lbl_voice_assistant: "వాయిస్ అసిస్టెంట్",
        lbl_open_va_space: "పూర్తి హబ్ తెరవండి",
        va_status_ready: "మాట్లాడటానికి మైక్ క్లిక్ చేయండి...",
        va_status_listening: "వింటోంది (Whisper AI)... మాట్లాడిన తర్వాత మైక్ మళ్లీ క్లిక్ చేయండి",
        va_status_processing: "Whisper AI విశ్లేషిస్తోంది...",
        va_welcome_msg: `"యంత్ర ఆరోగ్యం, సెన్సార్ విలువలు లేదా వైఫల్యం ప్రమాదం గురించి నన్ను అడగండి."`,
        lbl_try_saying: "ఇలా అడగండి:",
        chip_how_machine: "యంత్రం ఎలా పనిచేస్తోంది?",
        chip_failure_risk: "వైఫల్యం ప్రమాదం ఎంత?",
        chip_maint_advice: "నిర్వహణ సలహా ఇవ్వండి",
        chip_latest_sensors: "తాజా సెన్సార్ విలువలను చూపించు",
        chip_temp_query: "ఉష్ణోగ్రత ఎంత ఉంది?",
        chip_vib_query: "వైబ్రేషన్ ఎంత ఉంది?",
        chip_curr_query: "కరెంట్ ఎంత ఉంది?",
        chip_pres_query: "పీడనం ఎంత ఉంది?",
        lbl_powered_by_ai: "Gemini 2.0 Flash, Whisper STT & Audio8 TTS ద్వారా ఆధారితం",

        // Dedicated Voice Assistant Space
        page_voice_title: "లైవ్ ఇంటరాక్టివ్ AI వాయిస్ అసిస్టెంట్ (Gemini 2.0 Flash)",
        page_voice_subtitle: "ఇంగ్లీష్, తెలుగు లేదా హిందీలో మాట్లాడండి (Whisper STT) లేదా టైప్ చేయండి. సెషన్ సంభాషణ చరిత్ర కింద భద్రపరచబడుతుంది.",
        btn_clear_voice_history: "చరిత్రను తొలగించు",
        lbl_speech_engine: "Google Gemini 2.0 Flash + Whisper STT ఇంజిన్",
        lbl_quick_diagnostics: "త్వరిత టెలిమెట్రీ ప్రశ్నలు:",
        lbl_voice_session_history: "వాయిస్ & ప్రశ్నల చరిత్ర",
        msg_no_voice_history: "ఈ సెషన్‌లో ఇంకా ఎలాంటి ప్రశ్నలు అడగలేదు. మైక్రోఫోన్‌లో మాట్లాడండి లేదా బటన్ క్లిక్ చేయండి!",

        // Alerts Banner
        msg_no_critical_alerts: "ఎలాంటి క్లిష్టమైన హెచ్చరికలు లేవు. యంత్రం సాధారణ పరిమితుల్లో పనిచేస్తోంది.",

        // Status names
        status_normal: "సాధారణం",
        status_warning: "హెచ్చరిక",
        status_critical: "ప్రమాదకరం",

        // Deep Sensor Monitor Page
        page_sensor_monitor_title: "వివరణాత్మక పారిశ్రామిక సెన్సార్ మానిటర్",
        page_sensor_monitor_subtitle: "సమగ్ర నిజ-సమయ టెలిమెట్రీ నిర్ధారణ, ఆరోగ్య సూచిక, గరిష్ట/కనిష్ట కొలతలు మరియు ఆపరేటింగ్ పరిస్థితులు.",
        lbl_connectivity_ok: "సెన్సార్లు కనెక్ట్ చేయబడ్డాయి (4/4)",
        lbl_interval_2s: "నమూనా వ్యవధి: 2.0s",
        lbl_sensor_health: "సెన్సార్ ఆరోగ్యం",
        lbl_avg_value: "సగటు విలువ",
        lbl_peak_max: "గరిష్ట విలువ (పీక్)",
        lbl_lowest_min: "కనిష్ట విలువ",
        lbl_samples: "మొత్తం నమూనాలు",
        lbl_condition: "పరిస్థితి",
        lbl_nominal_thermal: "సాధారణ ఉష్ణోగ్రత",
        lbl_bearing_stable: "బేరింగ్ స్థిరంగా ఉంది",
        lbl_load_nominal: "సాధారణ లోడ్",
        lbl_fluid_stable: "ఫ్లూయిడ్ లైన్ స్థిరంగా ఉంది",

        // Deep Live Charts Page
        page_live_charts_title: "పూర్తి స్క్రీన్ లైవ్ సెన్సార్ వేవ్‌ఫారమ్‌లు & ట్రెండ్ విశ్లేషణ",
        page_live_charts_subtitle: "హై-రిజల్యూషన్ సమయ-శ్రేణి వేవ్‌ఫారమ్ స్ట్రీమింగ్ మరియు పరిమితి సరిహద్దులు.",
        chart_temp_title: "ఉష్ణోగ్రత స్ట్రీమ్ (°C)",
        chart_vib_title: "వైబ్రేషన్ వేవ్‌ఫారమ్ (mm/s)",
        chart_curr_title: "స్పిండిల్ మోటార్ కరెంట్ (A)",
        chart_pres_title: "హైడ్రాలిక్ లైన్ ప్రెజర్ (bar)",
        lbl_current: "ప్రస్తుతం",
        lbl_avg: "సగటు",
        lbl_threshold: "పరిమితి",

        // History Page
        page_history_title: "చారిత్రక టెలిమెట్రీ స్ట్రీమ్ లాగ్‌లు",
        page_history_subtitle: "ML అంచనా వేసిన ప్రమాదం మరియు స్థితి వర్గీకరణలతో కూడిన సెన్సార్ రీడింగ్‌ల రికార్డు.",
        opt_all_status: "అన్ని స్థితులు",
        opt_normal_only: "సాధారణం మాత్రమే",
        opt_warning_only: "హెచ్చరిక మాత్రమే",
        opt_critical_only: "ప్రమాదకరం మాత్రమే",

        // Alerts Page
        page_alerts_title: "ప్రిడిక్టివ్ మెయింటెనెన్స్ హెచ్చరికలు & అసాధారణ కేంద్రం",
        page_alerts_subtitle: "అసాధారణ యాంత్రిక ప్రవర్తన, ఉష్ణ వ్యత్యాసాలు మరియు వైఫల్య హెచ్చరికల నిజ-సమయ బహుభాషా వర్గీకరణ.",
        btn_clear_alerts: "హెచ్చరికలను క్లియర్ చేయండి",
        alert_sys_initialized: "PredictX AI డయాగ్నస్టిక్ ఇంజిన్ యాక్టివ్‌గా ఉంది",
        alert_sys_initialized_desc: "నిరంతర టెలిమెట్రీ స్ట్రీమ్ కనెక్ట్ చేయబడింది. రాండమ్ ఫారెస్ట్ ML మోడల్ సెన్సార్‌లను పర్యవేక్షిస్తోంది.",

        // Reports Page
        page_reports_title: "ఆస్తి ఆరోగ్యం & విశ్వసనీయత నివేదిక",
        page_reports_subtitle: "CNC మిల్లింగ్ స్పిండిల్ యూనిట్ #4 కొరకు నిర్వహణ సారాంశం మరియు విశ్వసనీయత సూచిక.",
        rep_predicted_uptime: "అంచనా వేసిన అప్‌టైమ్",
        rep_uptime_desc: "ప్రస్తుత సెన్సార్ డేటా ఆధారంగా",
        rep_mtbf: "అంచనా వేసిన MTBF",
        rep_mtbf_desc: "వైఫల్యాల మధ్య సగటు సమయం",
        rep_model_confidence: "ML మోడల్ ఖచ్చితత్వం",
        rep_model_conf_desc: "రాండమ్ ఫారెస్ట్ F1-స్కోరు: 0.968",
        rep_checklist_title: "ప్రామాణిక నివారణ నిర్వహణ చెక్‌లిస్ట్",
        chk_1: "స్పిండిల్ బేరింగ్ లూబ్రికేషన్ తనిఖీ (నెలవారీ)",
        chk_2: "హైడ్రాలిక్ లైన్ ప్రెజర్ సీల్ ధృవీకరణ (ద్వైవారిక)",
        chk_3: "డ్రైవ్ మోటార్ కరెంట్ డ్రా కాలిబ్రేషన్ (త్రైమాసిక)",
        chk_4: "థర్మల్ హీట్ సింక్ & ఫ్యాన్ ఫిల్టర్ శుభ్రపరచడం (వారపు)",

        // Settings Page
        page_settings_title: "ప్లాట్‌ఫారమ్ కాన్ఫిగరేషన్ & సిమ్యులేటర్ సెట్టింగ్‌లు",
        page_settings_subtitle: "స్ట్రీమింగ్ వేగం, Gemini API కీ, వాయిస్ స్పీచ్ ఆడియో మరియు టెలిమెట్రీ వ్యవధులను సర్దుబాటు చేయండి.",
        set_simulator_speed: "సిమ్యులేటర్ స్ట్రీమ్ వేగం",
        set_simulator_desc: "sensor_data.csv నుండి సెన్సార్ వరుసలు ఎంత వేగంగా స్ట్రీమ్ కావాలో నియంత్రించండి.",
        set_voice_audio: "వాయిస్ అసిస్టెంట్ ఆడియో అవుట్‌పుట్ (Audio8 TTS)",
        set_voice_desc: "స్పీచ్ ఆడియో ఫీడ్‌బ్యాక్ (టెక్స్ట్-టు-స్పీచ్) ను ప్రారంభించండి లేదా నిలిపివేయండి.",

        // About Page
        page_about_title: "PredictX ఇండస్ట్రియల్ AI గురించి",
        page_about_subtitle: "స్మార్ట్ ఇండియా హ్యాకథాన్ కోసం రూపొందించబడిన ప్రిడిక్టివ్ మెయింటెనెన్స్ ప్రోటోటైప్.",
        about_desc_p1: "PredictX క్లిష్టమైన పారిశ్రామిక ఆస్తుల కోసం సమగ్ర ప్రిడిక్టివ్ నిర్వహణను ప్రదర్శిస్తుంది. సమయ-శ్రేణి సెన్సార్ డేటాను స్ట్రీమింగ్ చేస్తూ, మెషిన్ లెర్నింగ్ రాండమ్ ఫారెస్ట్ మోడల్ ద్వారా విశ్లేషించి, వైఫల్యాలు సంభవించకముందే ముందస్తు నివారణ చర్యలను అందిస్తుంది."
    },

    hi: {
        tag_predictive_maint: "पूर्वानुमानित रखरखाव",
        nav_dashboard: "डैशबोर्ड",
        nav_sensor_monitor: "सेंसर मॉनिटर",
        nav_live_charts: "लाइव चार्ट",
        nav_voice_assistant: "वॉइस असिस्टेंट",
        nav_history: "इतिहास (हिस्ट्री)",
        nav_alerts: "अलर्ट",
        nav_reports: "रिपोर्ट",
        nav_settings: "सेटिंग्स",
        nav_about: "के बारे में",
        lbl_system_status: "सिस्टम स्थिति",
        lbl_all_systems_operational: "सभी प्रणालियां सामान्य रूप से कार्यरत हैं",
        lbl_machine_prefix: "मशीन :",
        lbl_live: "लाइव",

        // Experiment Controls
        lbl_select_experiment: "प्रयोग चुनें:",
        btn_start_test: "परीक्षण शुरू करें",
        btn_stop_test: "रोकें",
        btn_reset_test: "रीसेट",
        lbl_curr_exp: "वर्तमान प्रयोग:",
        lbl_curr_row: "वर्तमान पंक्ति:",
        lbl_process: "प्रक्रिया:",
        lbl_tool_cond: "टूल स्थिति:",
        lbl_alert_state: "अलर्ट:",
        lbl_test_state: "परीक्षण स्थिति:",

        // KPI Labels
        lbl_machine_status: "मशीन स्थिति",
        lbl_machine_health: "मशीन स्वास्थ्य",
        lbl_failure_risk: "विफलता जोखिम",
        lbl_maintenance_due: "रखरखाव नियत",
        unit_days: "दिन",
        sub_machine_operating_normally: "मशीन सामान्य रूप से काम कर रही है",
        sub_machine_warning: "चेतावनी: बढ़ा हुआ जोखिम देखा गया",
        sub_machine_critical: "गंभीर: तत्काल घटक विफलता",
        sub_health_excellent: "उत्कृष्ट",
        sub_health_moderate: "मध्यम घिसाव",
        sub_health_critical: "गंभीर स्थिति",
        sub_risk_low: "कम जोखिम",
        sub_risk_medium: "मध्यम जोखिम",
        sub_risk_high: "गंभीर विफलता जोखिम",
        sub_next_maintenance: "अगला रखरखाव चक्र",

        // Sensors
        sensor_temperature: "तापमान",
        sensor_vibration: "कंपन (वाइब्रेशन)",
        sensor_current: "विद्युत धारा (करंट)",
        sensor_pressure: "दबाव (प्रेशर)",
        lbl_normal_range: "सामान्य सीमा",
        lbl_maint_recommendation: "रखरखाव अनुशंसा",

        // Charts & Tables
        lbl_live_sensor_charts: "लाइव सेंसर चार्ट",
        lbl_recent_sensor_readings: "हाल की सेंसर रीडिंग",
        legend_temp: "तापमान (°C)",
        legend_vib: "कंपन (mm/s)",
        legend_curr: "करंट (A)",
        legend_pres: "दबाव (bar)",
        th_time: "समय",
        th_temp: "तापमान (°C)",
        th_vib: "कंपन (mm/s)",
        th_curr: "करंट (A)",
        th_pres: "दबाव (bar)",
        th_timestamp: "टाइमस्टैम्प",
        th_failure_risk: "विफलता जोखिम",
        th_health_score: "स्वास्थ्य स्कोर",
        th_status: "स्थिति",
        msg_connecting_telemetry: "लाइव टेलीमेट्री स्ट्रीम से कनेक्ट हो रहा है...",
        msg_loading_history: "ऐतिहासिक टेलीमेट्री डेटा लोड हो रहा है...",

        // Voice Assistant
        lbl_voice_assistant: "वॉइस असिस्टेंट",
        lbl_open_va_space: "पूर्ण हब खोलें",
        va_status_ready: "बोलने के लिए माइक्रोफ़ोन दबाएं...",
        va_status_listening: "सुन रहा हूँ (Whisper AI)... बोलने के बाद पुनः माइक दबाएं",
        va_status_processing: "Whisper AI पहचान कर रहा है...",
        va_welcome_msg: `"मुझसे मशीन स्वास्थ्य, सेंसर रीडिंग, या विफलता जोखिम के बारे में पूछें।"`,
        lbl_try_saying: "ऐसे पूछें:",
        chip_how_machine: "मशीन कैसी चल रही है?",
        chip_failure_risk: "विफलता का जोखिम क्या है?",
        chip_maint_advice: "रखरखाव सलाह दें",
        chip_latest_sensors: "नवीनतम सेंसर मान दिखाएं",
        chip_temp_query: "तापमान कितना है?",
        chip_vib_query: "कंपन कितना है?",
        chip_curr_query: "करंट कितना है?",
        chip_pres_query: "दबाव कितना है?",
        lbl_powered_by_ai: "Gemini 2.0 Flash, Whisper STT & Audio8 TTS द्वारा संचालित",

        // Dedicated Voice Assistant Space
        page_voice_title: "लाइव इंटरएक्टिव AI वॉइस असिस्टेंट (Gemini 2.0 Flash)",
        page_voice_subtitle: "अंग्रेजी, तेलुगु या हिंदी में बोलकर (Whisper STT) या लिखकर प्रश्न पूछें। संपूर्ण सत्र वार्तालाप इतिहास नीचे सुरक्षित है।",
        btn_clear_voice_history: "इतिहास साफ़ करें",
        lbl_speech_engine: "Google Gemini 2.0 Flash + Whisper STT इंजन",
        lbl_quick_diagnostics: "त्वरित टेलीमेट्री प्रश्न:",
        lbl_voice_session_history: "वॉइस और प्रश्न इतिहास",
        msg_no_voice_history: "इस सत्र में अभी तक कोई प्रश्न नहीं पूछा गया है। माइक्रोफ़ोन में बोलें या प्रश्न चिप पर क्लिक करें!",

        // Alerts Banner
        msg_no_critical_alerts: "कोई गंभीर अलर्ट नहीं है। मशीन सामान्य मापदंडों के भीतर काम कर रही है।",

        // Status names
        status_normal: "सामान्य",
        status_warning: "चेतावनी",
        status_critical: "गंभीर",

        // Deep Sensor Monitor Page
        page_sensor_monitor_title: "विस्तृत औद्योगिक सेंसर मॉनिटर",
        page_sensor_monitor_subtitle: "व्यापक वास्तविक समय टेलीमेट्री निदान, स्वास्थ्य सूचकांक, न्यूनतम/अधिकतम मेट्रिक्स और परिचालन स्थितियां।",
        lbl_connectivity_ok: "सेंसर जुड़े हुए हैं (4/4)",
        lbl_interval_2s: "नमूनाकरण: 2.0s",
        lbl_sensor_health: "सेंसर स्वास्थ्य",
        lbl_avg_value: "औसत मान",
        lbl_peak_max: "उच्चतम (पीक)",
        lbl_lowest_min: "न्यूनतम मान",
        lbl_samples: "कुल नमूने",
        lbl_condition: "स्थिति",
        lbl_nominal_thermal: "सामान्य तापीय स्थिति",
        lbl_bearing_stable: "बेयरिंग स्थिर",
        lbl_load_nominal: "लोड सामान्य",
        lbl_fluid_stable: "हाइड्रोलिक लाइन स्थिर",

        // Deep Live Charts Page
        page_live_charts_title: "पूर्ण स्क्रीन लाइव सेंसर तरंग और रुझान विश्लेषण",
        page_live_charts_subtitle: "सीमा सीमाओं और गतिशील सांख्यिकीय बैंड के साथ उच्च-रिज़ॉल्यूशन समय-श्रृंखला वेवफॉर्म स्ट्रीमिंग।",
        chart_temp_title: "तापमान स्ट्रीम (°C)",
        chart_vib_title: "कंपन वेवफॉर्म (mm/s)",
        chart_curr_title: "स्पिंडल मोटर करंट (A)",
        chart_pres_title: "हाइड्रोलिक लाइन दबाव (bar)",
        lbl_current: "वर्तमान",
        lbl_avg: "औसत",
        lbl_threshold: "सीमा",

        // History Page
        page_history_title: "ऐतिहासिक टेलीमेट्री स्ट्रीम लॉग",
        page_history_subtitle: "ML द्वारा अनुमानित जोखिम और स्थिति वर्गीकरण के साथ सेंसर ट्रांसमिशन का कालानुक्रमिक रिकॉर्ड।",
        opt_all_status: "सभी स्थितियां",
        opt_normal_only: "केवल सामान्य",
        opt_warning_only: "केवल चेतावनी",
        opt_critical_only: "केवल गंभीर",

        // Alerts Page
        page_alerts_title: "पूर्वानुमानित रखरखाव अलर्ट और विसंगति केंद्र",
        page_alerts_subtitle: "असामान्य यांत्रिक व्यवहार, तापीय विचलन और आसन्न विफलता चेतावनियों का बहुभाषी वास्तविक समय वर्गीकरण।",
        btn_clear_alerts: "अलर्ट लॉग साफ़ करें",
        alert_sys_initialized: "PredictX AI डायग्नोस्टिक इंजन सक्रिय",
        alert_sys_initialized_desc: "निरंतर टेलीमेट्री स्ट्रीम जुड़ी हुई है। रैंडम फ़ॉरेस्ट ML मॉडल सेंसर की निगरानी कर रहा है।",

        // Reports Page
        page_reports_title: "संपत्ति स्वास्थ्य और विश्वसनीयता रिपोर्ट",
        page_reports_subtitle: "CNC मिलिंग स्पिंडल यूनिट #4 के लिए कार्यकारी रखरखाव अवलोकन और विश्वसनीयता सूचकांक।",
        rep_predicted_uptime: "अनुमानित अपटाइम",
        rep_uptime_desc: "वर्तमान सेंसर डेटा पर आधारित",
        rep_mtbf: "अनुमानित MTBF",
        rep_mtbf_desc: "विफलताओं के बीच औसत समय",
        rep_model_confidence: "ML मॉडल सटीकता",
        rep_model_conf_desc: "रैंडम फ़ॉरेस्ट F1-स्कोर: 0.968",
        rep_checklist_title: "मानक निवारक रखरखाव चेकलिस्ट",
        chk_1: "स्पिंडल बेयरिंग स्नेहन निरीक्षण (मासिक)",
        chk_2: "हाइड्रोलिक लाइन प्रेशर सील सत्यापन (पाक्षिक)",
        chk_3: "ड्राइव मोटर करंट ड्रा अंशांकन (त्रैमासिक)",
        chk_4: "थर्मल हीट सिंक और पंखे के फिल्टर की सफाई (साप्ताहिक)",

        // Settings Page
        page_settings_title: "प्लेटफ़ॉर्म कॉन्फ़िगरेशन और सिम्युलेटर सेटिंग्स",
        page_settings_subtitle: "स्ट्रीमिंग गति, Gemini API कुंजी, वॉइस स्पीच ऑडियो और टेलीमेट्री अंतराल को समायोजित करें।",
        set_simulator_speed: "सिम्युलेटर स्ट्रीम गति",
        set_simulator_desc: "नियंत्रित करें कि sensor_data.csv से सेंसर पंक्तियाँ कितनी तेज़ी से स्ट्रीम होती हैं।",
        set_voice_audio: "वॉइस असिस्टेंट ऑडियो आउटपुट (Audio8 TTS)",
        set_voice_desc: "वॉइस फीडबैक (टेक्स्ट-टू-स्पीच) को सक्षम या अक्षम करें।",

        // About Page
        page_about_title: "PredictX इंडस्ट्रियल AI के बारे में",
        page_about_subtitle: "स्मार्ट इंडिया हैकाथॉन के लिए निर्मित पूर्वानुमानात्मक रखरखाव प्रोटोटाइप।",
        about_desc_p1: "PredictX औद्योगिक संपत्तियों के लिए व्यापक पूर्वानुमानित रखरखाव प्रदर्शित करता है। समय-श्रृंखला सेंसर डेटा को स्ट्रीम करके और ML रैंडम फ़ॉरेस्ट मॉडल द्वारा उसका विश्लेषण करके विफलता से पहले समाधान प्रदान करता है।"
    }
};

// =============================================================================
// CENTRALIZED MULTILINGUAL ALERT & NOTIFICATION MESSAGE GENERATOR
// =============================================================================
function generate_alert_message(alertType, lang, sensorData = {}, extraMeta = {}) {
    lang = (lang || currentLang || "en").toLowerCase();
    if (!["en", "te", "hi"].includes(lang)) lang = "en";

    const temp = sensorData.temperature !== undefined ? parseFloat(sensorData.temperature).toFixed(1) : (latestLiveStatus.temperature ? latestLiveStatus.temperature.toFixed(1) : "55.0");
    const vib = sensorData.vibration !== undefined ? parseFloat(sensorData.vibration).toFixed(2) : (latestLiveStatus.vibration ? latestLiveStatus.vibration.toFixed(2) : "2.50");
    const curr = sensorData.current !== undefined ? parseFloat(sensorData.current).toFixed(2) : (latestLiveStatus.current ? latestLiveStatus.current.toFixed(2) : "8.50");
    const pres = sensorData.pressure !== undefined ? parseFloat(sensorData.pressure).toFixed(2) : (latestLiveStatus.pressure ? latestLiveStatus.pressure.toFixed(2) : "4.00");
    
    const risk = extraMeta.risk !== undefined ? Math.round(extraMeta.risk) : Math.round(latestLiveStatus.failure_risk || 0);
    const health = extraMeta.health !== undefined ? Math.round(extraMeta.health) : Math.round(latestLiveStatus.machine_health || 100);
    const rawFault = extraMeta.failure_type || latestLiveStatus.failure_type || "None";

    // Localize fault component names
    let faultDesc = {
        en: "spindle component",
        te: "స్పిండిల్ కాంపోనెంట్",
        hi: "स्पिंडल घटक"
    };

    const cleanFt = rawFault ? rawFault.toLowerCase() : "";
    if (cleanFt.includes("tool") || cleanFt.includes("wear") || cleanFt.includes("chatter")) {
        faultDesc = {
            en: "cutting tool wear and spindle chatter",
            te: "స్పిండిల్ వైబ్రేషన్ మరియు కట్టింగ్ టూల్ అరుగుదల",
            hi: "स्पिंडल कंपन और कटिंग टूल घिसाव"
        };
    } else if (cleanFt.includes("clamping") || cleanFt.includes("pressure")) {
        faultDesc = {
            en: "inadequate clamping pressure",
            te: "తక్కువ క్లాంపింగ్ ప్రెజర్",
            hi: "अपर्याप्त क्लैंपिंग दबाव"
        };
    } else if (cleanFt.includes("flank")) {
        faultDesc = {
            en: "progressive tool flank wear",
            te: "కట్టింగ్ టూల్ అరుగుదల",
            hi: "कटिंग टूल का घिसाव"
        };
    } else if (cleanFt.includes("surface") || cleanFt.includes("drag")) {
        faultDesc = {
            en: "surface flaw risk from tool wear",
            te: "ఉపరితల లోపం మరియు టూల్ అరుగుదల",
            hi: "सतह दोष और टूल घिसाव"
        };
    } else if (cleanFt.includes("thermal") || cleanFt.includes("temp") || cleanFt.includes("overheat")) {
        faultDesc = {
            en: "spindle thermal overheating",
            te: "స్పిండిల్ ఉష్ణోగ్రత పెరుగుదల",
            hi: "स्पिंडल अधिक गरम होना"
        };
    }

    const typeKey = (alertType || "").toUpperCase();

    // 1. HIGH TEMPERATURE ALERT
    if (typeKey.includes("TEMP") || typeKey === "HIGH_TEMPERATURE") {
        if (lang === "te") return `హెచ్చరిక! ఉష్ణోగ్రత ఎక్కువగా ఉంది (${temp}°C). వేడిమి వలన స్పిండిల్ మోటార్ దెబ్బతినే ప్రమాదం ఉంది.`;
        if (lang === "hi") return `चेतावनी! तापमान का स्तर बहुत अधिक है (${temp}°C)। अधिक गर्मी के कारण स्पिंडल मोटर को नुकसान हो सकता है।`;
        return `Warning! High temperature detected (${temp}°C). Thermal overheating may cause spindle motor damage.`;
    }

    // 2. HIGH VIBRATION ALERT
    if (typeKey.includes("VIB") || typeKey === "HIGH_VIBRATION") {
        if (lang === "te") return `హెచ్చరిక! వైబ్రేషన్ స్థాయి ఎక్కువగా ఉంది (${vib} mm/s). మెషిన్ వైఫల్యం లేదా స్పిండిల్ చట్టరింగ్ సంభవించే అవకాశం ఉంది.`;
        if (lang === "hi") return `चेतावनी! कंपन का स्तर बहुत अधिक है (${vib} mm/s)। मशीन में खराबी या स्पिंडल कंपन होने की संभावना है।`;
        return `Warning! High vibration detected (${vib} mm/s). Machine failure or spindle chatter may occur.`;
    }

    // 3. HIGH CURRENT ALERT
    if (typeKey.includes("CURR") || typeKey === "HIGH_CURRENT") {
        if (lang === "te") return `హెచ్చరిక! అధిక కరెంట్ డ్రా గుర్తించబడింది (${curr} A). మోటార్ ఓవర్‌లోడ్ అయ్యే ప్రమాదం ఉంది.`;
        if (lang === "hi") return `चेतावनी! उच्च करंट ड्रा दर्ज किया गया है (${curr} A)। मोटर ओवरलोड का जोखिम अधिक है।`;
        return `Warning! High motor current draw detected (${curr} A). Motor overload risk is elevated.`;
    }

    // 4. ABNORMAL CLAMPING PRESSURE ALERT
    if (typeKey.includes("PRES") || typeKey === "ABNORMAL_PRESSURE" || typeKey === "LOW_PRESSURE") {
        if (lang === "te") return `హెచ్చరిక! అసాధారణ క్లాంపింగ్ పీడనం గుర్తించబడింది (${pres} bar). వర్క్‌పీస్ జారే ప్రమాదం ఉంది.`;
        if (lang === "hi") return `चेतावनी! असामान्य क्लैंपिंग दबाव दर्ज किया गया है (${pres} bar)। वर्कपीस फिसलने का खतरा है।`;
        return `Warning! Abnormal clamping pressure detected (${pres} bar). Workpiece slip risk elevated.`;
    }

    // 5. CRITICAL MACHINE CONDITION / IMMINENT BREAKDOWN WARNING
    if (typeKey === "CRITICAL" || typeKey === "CRITICAL_PREDICTION" || typeKey === "CRITICAL_MACHINE_CONDITION") {
        if (lang === "te") return `అత్యవసర హెచ్చరిక! మెషిన్‌లో తీవ్రమైన ${faultDesc.te} సమస్య వచ్చే ప్రమాదం ఎక్కువగా ఉన్నట్లు అంచనా వేయబడింది. బ్రేక్‌డౌన్ ఇంకా జరగలేదు, కానీ త్వరలోనే జరిగే అవకాశముంది. ప్రస్తుత వైఫల్య ప్రమాదం ${risk} శాతం. దయచేసి వెంటనే మెషిన్‌ను తనిఖీ చేసి ముందస్తు నివారణ చర్యలు తీసుకోండి.`;
        if (lang === "hi") return `अति आवश्यक चेतावनी! मशीन में गंभीर ${faultDesc.hi} होने का उच्च जोखिम अनुमानित है। खराबी अभी उत्पन्न नहीं हुई है, परंतु शीघ्र होने की संभावना है। विफलता जोखिम ${risk} प्रतिशत है। कृपया मशीन का तत्काल निरीक्षण करें और निवारक कार्रवाई करें।`;
        return `Urgent Warning. High probability of imminent ${faultDesc.en} is predicted. The breakdown has not occurred yet, but conditions indicate it may happen soon. Failure risk is at ${risk} percent. Immediate preventive inspection and maintenance are required.`;
    }

    // 6. PREDICTIVE WARNING (ELEVATED RISK)
    if (typeKey === "WARNING" || typeKey === "PREDICTIVE_WARNING" || typeKey === "MACHINE_FAILURE_PREDICTION") {
        if (lang === "te") return `హెచ్చరిక. మెషిన్‌లో ${faultDesc.te} సమస్య వచ్చే అవకాశం ఉన్నట్లు ముందస్తుగా అంచనా వేయబడింది. సమస్య ఇంకా సంభవించలేదు, కానీ త్వరలో సంభవించే అవకాశం ఉంది. ప్రస్తుత వైఫల్య ప్రమాదం ${risk} శాతం. దయచేసి మెషిన్‌ను తనిఖీ చేసి ముందస్తు నిర్వహణ చర్యలు తీసుకోండి.`;
        if (lang === "hi") return `चेतावनी। मशीन में ${faultDesc.hi} की समस्या होने की संभावना का अनुमान लगाया गया है। समस्या अभी उत्पन्न नहीं हुई है, लेकिन जल्द होने की संभावना है। वर्तमान विफलता जोखिम ${risk} प्रतिशत है। कृपया मशीन की जांच करें और निवारक रखरखाव करें।`;
        return `Warning. A potential ${faultDesc.en} problem is predicted. The problem has not occurred yet, but the machine is showing signs that it may occur soon. Current failure risk is at ${risk} percent. Please inspect the machine and take preventive maintenance action.`;
    }

    // 7. MAINTENANCE RECOMMENDATION
    if (typeKey.includes("MAINT") || typeKey === "MAINTENANCE_REQUIRED" || typeKey === "RECOMMENDATION") {
        const severity = extraMeta.severity || (risk > 65 ? "CRITICAL" : (risk > 30 ? "WARNING" : "NORMAL"));
        if (severity === "CRITICAL") {
            if (lang === "te") return `తక్షణ నిర్వహణ అవసరం! సంభావ్య ${faultDesc.te} గుర్తించబడింది. తనిఖీ కోసం స్పిండిల్‌ను వెంటనే ఆపండి.`;
            if (lang === "hi") return `तत्काल रखरखाव आवश्यक है! संभावित ${faultDesc.hi} का पता चला। निरीक्षण के लिए मशीन तुरंत बंद करें।`;
            return `Maintenance required immediately! Possible ${faultDesc.en} detected. Shut down spindle for inspection.`;
        } else if (severity === "WARNING") {
            if (lang === "te") return `ముందస్తు నివారణ నిర్వహణ షెడ్యూల్ చేయండి (${faultDesc.te}) మరియు సెన్సార్ విలువలను జాగ్రత్తగా గమనించండి.`;
            if (lang === "hi") return `निवारक रखरखाव शेड्यूल करें (${faultDesc.hi}) और सेंसर मानों की बारीकी से निगरानी करें।`;
            return `Schedule preventive maintenance for ${faultDesc.en} and closely monitor sensor values.`;
        } else {
            if (lang === "te") return `యంత్రం సాధారణంగా పనిచేస్తోంది. రెగ్యులర్ పర్యవేక్షణ కొనసాగించండి.`;
            if (lang === "hi") return `मशीन सामान्य रूप से काम कर रही है। नियमित निगरानी जारी रखें।`;
            return `Machine is operating normally. Continue regular monitoring.`;
        }
    }

    // 8. NORMAL SYSTEM STATUS
    if (typeKey === "NORMAL" || typeKey === "SYSTEM_OPERATIONAL") {
        if (lang === "te") return `ఎలాంటి క్లిష్టమైన హెచ్చరికలు లేవు. యంత్రం సాధారణ పరిమితుల్లో పనిచేస్తోంది.`;
        if (lang === "hi") return `कोई गंभीर अलर्ट नहीं है। मशीन सामान्य मापदंडों के भीतर काम कर रही है।`;
        return `No critical alerts. Machine is operating within normal parameters.`;
    }

    // Default safe fallback
    if (lang === "te") return `హెచ్చరిక: యంత్రం పరిస్థితిని గమనించండి. వైఫల్య ప్రమాదం: ${risk}%.`;
    if (lang === "hi") return `चेतावनी: मशीन की स्थिति पर ध्यान दें। विफलता जोखिम: ${risk}%।`;
    return `Warning: Pay attention to machine condition. Failure risk: ${risk}%.`;
}

// =============================================================================
// WEB AUDIO API SOUND CHIMES & EMERGENCY ALARM SYNTHESIZER
// =============================================================================
function getAudioContext() {
    if (!audioCtx) {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (AudioContextClass) {
            audioCtx = new AudioContextClass();
        }
    }
    if (audioCtx && audioCtx.state === 'suspended') {
        audioCtx.resume();
    }
    return audioCtx;
}

function playWarningChime() {
    const chk = document.getElementById("chkAudioFeedback");
    if (chk && !chk.checked) return;

    try {
        const ctx = getAudioContext();
        if (!ctx) return;

        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = "sine";
        osc.frequency.setValueAtTime(587.33, now); // D5
        osc.frequency.setValueAtTime(880.00, now + 0.15); // A5

        gain.gain.setValueAtTime(0.01, now);
        gain.gain.linearRampToValueAtTime(0.35, now + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(now);
        osc.stop(now + 0.6);
    } catch (e) {
        console.warn("[PREDICTX AUDIO] Chime error:", e);
    }
}

function playCriticalAlarmSound() {
    const chk = document.getElementById("chkAudioFeedback");
    if (chk && !chk.checked) return;

    try {
        const ctx = getAudioContext();
        if (!ctx) return;

        const now = ctx.currentTime;

        // Pulse 1
        const osc1 = ctx.createOscillator();
        const gain1 = ctx.createGain();
        osc1.type = "triangle";
        osc1.frequency.setValueAtTime(880.0, now);
        osc1.frequency.setValueAtTime(1174.66, now + 0.1);
        gain1.gain.setValueAtTime(0.01, now);
        gain1.gain.linearRampToValueAtTime(0.45, now + 0.03);
        gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
        osc1.connect(gain1);
        gain1.connect(ctx.destination);
        osc1.start(now);
        osc1.stop(now + 0.35);

        // Pulse 2
        const osc2 = ctx.createOscillator();
        const gain2 = ctx.createGain();
        osc2.type = "triangle";
        osc2.frequency.setValueAtTime(880.0, now + 0.35);
        osc2.frequency.setValueAtTime(1174.66, now + 0.45);
        gain2.gain.setValueAtTime(0.01, now + 0.35);
        gain2.gain.linearRampToValueAtTime(0.45, now + 0.38);
        gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.68);
        osc2.connect(gain2);
        gain2.connect(ctx.destination);
        osc2.start(now + 0.35);
        osc2.stop(now + 0.72);
    } catch (e) {
        console.warn("[PREDICTX AUDIO] Alarm sound error:", e);
    }
}

// =============================================================================
// SPEECH SYNTHESIS (AUDIO8 TTS) VOICE LOADER & SELECTOR
// =============================================================================
function loadBrowserVoices() {
    if (!('speechSynthesis' in window)) return;
    availableVoices = window.speechSynthesis.getVoices() || [];
}

if ('speechSynthesis' in window) {
    loadBrowserVoices();
    window.speechSynthesis.onvoiceschanged = () => {
        loadBrowserVoices();
    };
}

function getBestVoiceForLanguage(langCode) {
    if (!availableVoices || availableVoices.length === 0) {
        availableVoices = window.speechSynthesis.getVoices() || [];
    }

    const normalizedCode = langCode.toLowerCase().replace('_', '-');
    const langPrefix = normalizedCode.split('-')[0];

    // 1. Exact locale match (e.g. te-IN)
    let matchedVoice = availableVoices.find(v => {
        const vLang = (v.lang || "").toLowerCase().replace('_', '-');
        return vLang === normalizedCode;
    });

    // 2. Language prefix match (e.g. any 'te' voice)
    if (!matchedVoice) {
        matchedVoice = availableVoices.find(v => {
            const vLang = (v.lang || "").toLowerCase().replace('_', '-');
            return vLang.startsWith(langPrefix);
        });
    }

    // 3. Name based match (e.g. "Telugu", "Hindi", "India")
    if (!matchedVoice) {
        matchedVoice = availableVoices.find(v => {
            const vName = (v.name || "").toLowerCase();
            if (langPrefix === "te" && (vName.includes("telugu") || vName.includes("mohan") || vName.includes("shruti"))) return true;
            if (langPrefix === "hi" && (vName.includes("hindi") || vName.includes("swara") || vName.includes("madhur") || vName.includes("kalpana"))) return true;
            if (langPrefix === "en" && (vName.includes("india") || vName.includes("heera") || vName.includes("neerja") || vName.includes("ravi"))) return true;
            return false;
        });
    }

    return matchedVoice || null;
}

// =============================================================================
// INITIALIZATION
// =============================================================================
document.addEventListener("DOMContentLoaded", () => {
    initLanguage();
    initNavigation();
    initCharts();
    initClock();
    checkGeminiStatus();
    
    // Start background telemetry polling
    fetchTelemetryData();
    startTelemetryPolling(2000);
});

function initLanguage() {
    setLanguage(currentLang);
}

function setLanguage(lang) {
    if (!i18n[lang]) lang = "en";
    currentLang = lang;
    localStorage.setItem("predictx_lang", lang);

    // 1. Update active class on language selector buttons
    document.querySelectorAll(".lang-btn").forEach(btn => btn.classList.remove("active"));
    const activeBtn = document.getElementById(`langBtn${lang.charAt(0).toUpperCase() + lang.slice(1)}`);
    if (activeBtn) activeBtn.classList.add("active");

    // 2. Apply translations to all DOM elements with data-i18n attribute
    document.querySelectorAll("[data-i18n]").forEach(el => {
        const key = el.getAttribute("data-i18n");
        if (i18n[lang] && i18n[lang][key]) {
            el.textContent = i18n[lang][key];
        }
    });

    // 3. Update Voice Hub active language tag
    const voiceLangPill = document.getElementById("voiceActiveLangPill");
    if (voiceLangPill) {
        if (lang === "te") voiceLangPill.textContent = "భాష: తెలుగు (te-IN) • Gemini 2.0 Flash, Whisper STT & Audio8 TTS";
        else if (lang === "hi") voiceLangPill.textContent = "भाषा: हिन्दी (hi-IN) • Gemini 2.0 Flash, Whisper STT & Audio8 TTS";
        else voiceLangPill.textContent = "Language: English (en-IN) • Gemini 2.0 Flash, Whisper STT & Audio8 TTS";
    }

    // 4. Update dynamic labels
    updateStatusUI();
    updateRecommendationUI();
    updateAlertBannerUI();
    renderAllAlertCards();
}

function t(key) {
    if (i18n[currentLang] && i18n[currentLang][key]) {
        return i18n[currentLang][key];
    }
    return i18n["en"][key] || key;
}

function initNavigation() {
    const hash = window.location.hash.replace("#", "") || "dashboard";
    navigate(hash);

    window.addEventListener("hashchange", () => {
        const targetView = window.location.hash.replace("#", "") || "dashboard";
        navigate(targetView);
    });
}

function navigate(viewName) {
    const validViews = ["dashboard", "sensors", "charts", "voice", "history", "alerts", "reports", "settings", "about"];
    if (!validViews.includes(viewName)) viewName = "dashboard";
    activeView = viewName;

    document.querySelectorAll(".nav-item").forEach(item => {
        if (item.getAttribute("data-view") === viewName) {
            item.classList.add("active");
        } else {
            item.classList.remove("active");
        }
    });

    document.querySelectorAll(".view-panel").forEach(panel => {
        if (panel.id === `view-${viewName}`) {
            panel.classList.add("active");
        } else {
            panel.classList.remove("active");
        }
    });

    if (viewName === "charts") {
        setTimeout(updateDeepCharts, 50);
    } else if (viewName === "dashboard") {
        setTimeout(() => { if (overviewChart) overviewChart.update("none"); }, 50);
    } else if (viewName === "settings") {
        checkGeminiStatus();
    }
}

function toggleSidebar() {
    const sidebar = document.getElementById("sidebar");
    if (sidebar) sidebar.classList.toggle("open");
}

function initClock() {
    const timeEl = document.getElementById("liveTimeText");
    const dateEl = document.getElementById("liveDateText");

    const update = () => {
        const now = new Date();
        if (timeEl) timeEl.textContent = now.toLocaleTimeString();
        if (dateEl) dateEl.textContent = now.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
    };
    update();
    setInterval(update, 1000);
}

// =============================================================================
// EXPERIMENT CONTROLS & ISOLATED TESTING ENGINE
// =============================================================================
function resetLocalTelemetryBuffers() {
    telemetryHistory = [];
    sensorStats = {
        temp: { min: 999, max: -999, sum: 0, count: 0, peak: -999, lowest: 999, current: 42.6 },
        vib:  { min: 999, max: -999, sum: 0, count: 0, peak: -999, lowest: 999, current: 2.35 },
        curr: { min: 999, max: -999, sum: 0, count: 0, peak: -999, lowest: 999, current: 7.62 },
        pres: { min: 999, max: -999, sum: 0, count: 0, peak: -999, lowest: 999, current: 5.48 }
    };
    
    if (overviewChart) {
        overviewChart.data.labels = [];
        overviewChart.data.datasets.forEach(d => d.data = []);
        overviewChart.update("none");
    }
    if (deepTempChart) { deepTempChart.data.labels = []; deepTempChart.data.datasets[0].data = []; deepTempChart.update("none"); }
    if (deepVibChart)  { deepVibChart.data.labels = []; deepVibChart.data.datasets[0].data = []; deepVibChart.update("none"); }
    if (deepCurrChart) { deepCurrChart.data.labels = []; deepCurrChart.data.datasets[0].data = []; deepCurrChart.update("none"); }
    if (deepPresChart) { deepPresChart.data.labels = []; deepPresChart.data.datasets[0].data = []; deepPresChart.update("none"); }
}

async function onExperimentSelect(expId) {
    try {
        await fetch("/api/simulator/experiment", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ experiment_id: expId })
        });
        resetLocalTelemetryBuffers();
        await fetchTelemetryData();
    } catch (e) {
        console.error("[PREDICTX] Failed to select experiment:", e);
    }
}

async function startExperimentTest() {
    try {
        await fetch("/api/simulator/start", {
            method: "POST",
            headers: { "Content-Type": "application/json" }
        });
        await fetchTelemetryData();
    } catch (e) {
        console.error("[PREDICTX] Failed to start experiment test:", e);
    }
}

async function stopExperimentTest() {
    try {
        await fetch("/api/simulator/stop", {
            method: "POST",
            headers: { "Content-Type": "application/json" }
        });
        await fetchTelemetryData();
    } catch (e) {
        console.error("[PREDICTX] Failed to stop experiment test:", e);
    }
}

async function resetExperimentTest() {
    try {
        await fetch("/api/simulator/reset", {
            method: "POST",
            headers: { "Content-Type": "application/json" }
        });
        resetLocalTelemetryBuffers();
        await fetchTelemetryData();
    } catch (e) {
        console.error("[PREDICTX] Failed to reset experiment test:", e);
    }
}

// =============================================================================
// CHART.JS INITIALIZATION
// =============================================================================
function initCharts() {
    const chartFont = { family: "JetBrains Mono", size: 10 };
    const gridColor = "rgba(255, 255, 255, 0.05)";

    const ctxOverview = document.getElementById("dashOverviewChart")?.getContext("2d");
    if (ctxOverview) {
        overviewChart = new Chart(ctxOverview, {
            type: "line",
            data: {
                labels: [],
                datasets: [
                    { label: "Temp (°C)", borderColor: "#f97316", backgroundColor: "rgba(249, 115, 22, 0.1)", data: [], borderWidth: 2, pointRadius: 2, tension: 0.3, yAxisID: "y" },
                    { label: "Vib (mm/s)", borderColor: "#8b5cf6", backgroundColor: "rgba(139, 92, 246, 0.1)", data: [], borderWidth: 2, pointRadius: 2, tension: 0.3, yAxisID: "y" },
                    { label: "Curr (A)", borderColor: "#06b6d4", backgroundColor: "rgba(6, 182, 212, 0.1)", data: [], borderWidth: 2, pointRadius: 2, tension: 0.3, yAxisID: "y" },
                    { label: "Pres (bar)", borderColor: "#3b82f6", backgroundColor: "rgba(59, 130, 246, 0.1)", data: [], borderWidth: 2, pointRadius: 2, tension: 0.3, yAxisID: "y" }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                animation: false,
                plugins: { legend: { display: false } },
                scales: {
                    x: { grid: { color: gridColor }, ticks: { color: "#94a3b8", font: chartFont } },
                    y: { min: 0, max: 120, grid: { color: gridColor }, ticks: { color: "#94a3b8", font: chartFont } }
                }
            }
        });
    }

    deepTempChart = createDeepChart("chartTempDeep", "Temp (°C)", "#f97316", "rgba(249, 115, 22, 0.15)", 20, 120);
    deepVibChart  = createDeepChart("chartVibDeep", "Vib (mm/s)", "#8b5cf6", "rgba(139, 92, 246, 0.15)", 0, 12);
    deepCurrChart = createDeepChart("chartCurrDeep", "Curr (A)", "#06b6d4", "rgba(6, 182, 212, 0.15)", 0, 45);
    deepPresChart = createDeepChart("chartPresDeep", "Pres (bar)", "#3b82f6", "rgba(59, 130, 246, 0.15)", 0, 10);
}

function createDeepChart(canvasId, label, color, bgColor, minY, maxY) {
    const el = document.getElementById(canvasId);
    if (!el) return null;
    const ctx = el.getContext("2d");
    return new Chart(ctx, {
        type: "line",
        data: {
            labels: [],
            datasets: [{
                label: label,
                borderColor: color,
                backgroundColor: bgColor,
                fill: true,
                data: [],
                borderWidth: 2,
                pointRadius: 3,
                tension: 0.3
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            animation: false,
            plugins: {
                legend: { display: false },
                tooltip: { backgroundColor: "rgba(9, 14, 27, 0.95)", titleFont: { family: "JetBrains Mono" }, bodyFont: { family: "JetBrains Mono" } }
            },
            scales: {
                x: { grid: { color: "rgba(255, 255, 255, 0.05)" }, ticks: { color: "#94a3b8", font: { family: "JetBrains Mono", size: 10 } } },
                y: { min: minY, max: maxY, grid: { color: "rgba(255, 255, 255, 0.05)" }, ticks: { color: "#94a3b8", font: { family: "JetBrains Mono", size: 10 } } }
            }
        }
    });
}

// =============================================================================
// TELEMETRY STREAMING & BACKEND POLLING
// =============================================================================
function startTelemetryPolling(intervalMs) {
    if (pollingTimer) clearInterval(pollingTimer);
    pollingTimer = setInterval(fetchTelemetryData, intervalMs);
}

async function fetchTelemetryData() {
    try {
        const [statusRes, historyRes] = await Promise.all([
            fetch("/api/machine-status"),
            fetch("/api/history?limit=35")
        ]);

        if (!statusRes.ok || !historyRes.ok) return;

        const statusData = await statusRes.json();
        const historyData = await historyRes.json();

        if (statusData.status === "success") {
            processLatestStatus(statusData);
        }

        if (historyData.status === "success" && Array.isArray(historyData.history)) {
            processHistoryData(historyData.history);
        }
    } catch (err) {
        console.error("[PREDICTX] Telemetry fetch error:", err);
    }
}

function processLatestStatus(data) {
    const rawSensors = data.latest_sensor_data || {};
    const simInfo = data.simulation_info || {};
    
    latestLiveStatus = {
        machine_status: (data.current_machine_status || "NORMAL").toUpperCase(),
        machine_health: parseFloat(data.machine_health || 92),
        failure_risk: parseFloat(data.failure_risk || 18),
        recommended_action: data.recommended_action || "Machine operating normally. Continue regular monitoring.",
        failure_type: data.failure_type || "None",
        alert_triggered: Boolean(data.alert_triggered),
        experiment_id: data.experiment_id || "Exp_01",
        machining_process: data.machining_process || "Layer 1 Up",
        tool_condition: data.tool_condition || "unworn",
        clamp_pressure: parseFloat(data.clamp_pressure || 4.0),
        feedrate: parseFloat(data.feedrate || 6.0),
        temperature: parseFloat(rawSensors.temperature || 42.6),
        vibration: parseFloat(rawSensors.vibration || 2.35),
        current: parseFloat(rawSensors.current || 7.62),
        pressure: parseFloat(rawSensors.pressure || 4.0),
        row_index: parseInt(simInfo.row_index || data.row_index || 1),
        total_rows: parseInt(simInfo.total_rows || data.total_rows || 211),
        is_completed: Boolean(simInfo.is_completed || data.is_completed),
        is_paused: Boolean(simInfo.is_paused),
        timestamp: data.timestamp || ""
    };

    const headerMachine = document.getElementById("headerMachineName");
    if (headerMachine) {
        headerMachine.textContent = `CNC Milling - 01 (${latestLiveStatus.experiment_id} | ${latestLiveStatus.machining_process})`;
    }

    recordSensorStat("temp", latestLiveStatus.temperature);
    recordSensorStat("vib",  latestLiveStatus.vibration);
    recordSensorStat("curr", latestLiveStatus.current);
    recordSensorStat("pres", latestLiveStatus.pressure);

    updateDashboardUI();
    updateExperimentStationUI();
    updateSensorMonitorUI();
    checkAndTriggerPredictiveAlerts();
}

function recordSensorStat(key, val) {
    const st = sensorStats[key];
    st.current = val;
    st.count++;
    st.sum += val;
    if (val < st.min) st.min = val;
    if (val > st.max) st.max = val;
    if (val > st.peak) st.peak = val;
    if (val < st.lowest) st.lowest = val;
}

function processHistoryData(history) {
    telemetryHistory = history;
    
    if (overviewChart) {
        const labels = history.map(h => formatTime(h.timestamp || h.simulated_at));
        overviewChart.data.labels = labels;
        overviewChart.data.datasets[0].data = history.map(h => h.temperature);
        overviewChart.data.datasets[1].data = history.map(h => h.vibration * 10);
        overviewChart.data.datasets[2].data = history.map(h => h.current * 2.5);
        overviewChart.data.datasets[3].data = history.map(h => h.pressure * 10);
        overviewChart.update("none");
    }

    updateDeepCharts();
    updateDashboardTable(history);
    updateFullHistoryTable(history);
}

function formatTime(timestampStr) {
    if (!timestampStr) return "--:--";
    return timestampStr.includes(" ") ? timestampStr.split(" ")[1] : timestampStr;
}

// =============================================================================
// UI RENDERERS
// =============================================================================
function updateExperimentStationUI() {
    const selector = document.getElementById("expSelector");
    if (selector && selector.value !== latestLiveStatus.experiment_id) {
        selector.value = latestLiveStatus.experiment_id;
    }

    const expNameEl = document.getElementById("dashExpName");
    if (expNameEl) expNameEl.textContent = latestLiveStatus.experiment_id.replace("_", " ").toUpperCase();

    const expRowEl = document.getElementById("dashExpRow");
    if (expRowEl) expRowEl.textContent = `${latestLiveStatus.row_index} / ${latestLiveStatus.total_rows}`;

    const expProcEl = document.getElementById("dashExpProcess");
    if (expProcEl) expProcEl.textContent = latestLiveStatus.machining_process;

    const expToolEl = document.getElementById("dashExpTool");
    if (expToolEl) {
        if (latestLiveStatus.tool_condition === "worn") {
            expToolEl.className = "stat-val text-red";
            expToolEl.textContent = currentLang === "te" ? "అరిగిపోయినది (తీవ్రమైన వేర్)" : (currentLang === "hi" ? "घिसा हुआ (गंभीर घिसाव)" : "Worn (Severe Wear)");
        } else {
            expToolEl.className = "stat-val text-green";
            expToolEl.textContent = currentLang === "te" ? "కొత్తది (ఆరోగ్యకరమైనది)" : (currentLang === "hi" ? "अप्रयुक्त (स्वस्थ)" : "Unworn (Healthy)");
        }
    }

    const expAlertEl = document.getElementById("dashExpAlert");
    if (expAlertEl) {
        if (latestLiveStatus.alert_triggered) {
            expAlertEl.className = "stat-val text-red";
            const faultName = latestLiveStatus.failure_type !== "None" ? latestLiveStatus.failure_type : "";
            expAlertEl.textContent = currentLang === "te" ? `హెచ్చరిక యాక్టివ్ (${faultName})` : (currentLang === "hi" ? `अलर्ट सक्रिय (${faultName})` : `Triggered (${faultName})`);
        } else {
            expAlertEl.className = "stat-val text-green";
            expAlertEl.textContent = currentLang === "te" ? "హెచ్చరికలు లేవు" : (currentLang === "hi" ? "कोई अलर्ट नहीं" : "Not Triggered");
        }
    }

    const expStatusPill = document.getElementById("dashExpStatusPill");
    const startBtn = document.getElementById("btnStartTest");
    
    if (expStatusPill) {
        if (latestLiveStatus.is_completed) {
            expStatusPill.className = "exp-status-pill pill-completed";
            expStatusPill.textContent = currentLang === "te" ? "ప్రయోగం పూర్తయింది" : (currentLang === "hi" ? "प्रयोग पूरा हुआ" : "Experiment Completed");
            if (startBtn) startBtn.classList.remove("active-running");
        } else if (latestLiveStatus.is_paused) {
            expStatusPill.className = "exp-status-pill pill-paused";
            expStatusPill.textContent = currentLang === "te" ? "ఆపబడింది" : (currentLang === "hi" ? "विरामित" : "PAUSED");
            if (startBtn) startBtn.classList.remove("active-running");
        } else {
            expStatusPill.className = "exp-status-pill pill-running";
            expStatusPill.textContent = currentLang === "te" ? "స్ట్రీమింగ్" : (currentLang === "hi" ? "स्ट्रीमिंग" : "STREAMING");
            if (startBtn) startBtn.classList.add("active-running");
        }
    }
}

function updateDashboardUI() {
    const healthEl = document.getElementById("dashHealthVal");
    const healthBar = document.getElementById("dashHealthProgressBar");
    const riskEl = document.getElementById("dashRiskVal");
    const riskBar = document.getElementById("dashRiskProgressBar");
    const maintDueEl = document.getElementById("dashMaintDueVal");

    if (healthEl) healthEl.textContent = Math.round(latestLiveStatus.machine_health);
    if (healthBar) healthBar.style.width = `${latestLiveStatus.machine_health}%`;

    if (riskEl) riskEl.textContent = Math.round(latestLiveStatus.failure_risk);
    if (riskBar) riskBar.style.width = `${latestLiveStatus.failure_risk}%`;

    if (maintDueEl) {
        const daysLeft = latestLiveStatus.machine_health > 75 ? 15 : (latestLiveStatus.machine_health > 40 ? 4 : 1);
        maintDueEl.textContent = daysLeft;
    }

    const tempEl = document.getElementById("dashTempVal");
    const vibEl  = document.getElementById("dashVibVal");
    const currEl = document.getElementById("dashCurrVal");
    const presEl = document.getElementById("dashPresVal");

    if (tempEl) tempEl.textContent = latestLiveStatus.temperature.toFixed(1);
    if (vibEl)  vibEl.textContent  = latestLiveStatus.vibration.toFixed(2);
    if (currEl) currEl.textContent = latestLiveStatus.current.toFixed(2);
    if (presEl) presEl.textContent = latestLiveStatus.pressure.toFixed(2);

    updateStatusUI();
    updateRecommendationUI();
    updateAlertBannerUI();
}

function updateStatusUI() {
    const statusValEl = document.getElementById("dashStatusVal");
    const statusSubEl = document.getElementById("dashStatusSub");
    const healthSubEl = document.getElementById("dashHealthSub");
    const riskSubEl   = document.getElementById("dashRiskSub");

    const st = latestLiveStatus.machine_status;

    if (statusValEl) {
        statusValEl.className = "kpi-status-text";
        if (st === "NORMAL") {
            statusValEl.classList.add("status-normal-color");
            statusValEl.textContent = t("status_normal");
            if (statusSubEl) statusSubEl.textContent = t("sub_machine_operating_normally");
            if (healthSubEl) healthSubEl.textContent = t("sub_health_excellent");
            if (riskSubEl)   riskSubEl.textContent   = t("sub_risk_low");
        } else if (st === "WARNING") {
            statusValEl.classList.add("status-warning-color");
            statusValEl.textContent = t("status_warning");
            if (statusSubEl) statusSubEl.textContent = t("sub_machine_warning");
            if (healthSubEl) healthSubEl.textContent = t("sub_health_moderate");
            if (riskSubEl)   riskSubEl.textContent   = t("sub_risk_medium");
        } else {
            statusValEl.classList.add("status-critical-color");
            statusValEl.textContent = t("status_critical");
            if (statusSubEl) statusSubEl.textContent = t("sub_machine_critical");
            if (healthSubEl) healthSubEl.textContent = t("sub_health_critical");
            if (riskSubEl)   riskSubEl.textContent   = t("sub_risk_high");
        }
    }
}

function updateRecommendationUI() {
    const recEl = document.getElementById("dashRecText");
    if (!recEl) return;

    const st = latestLiveStatus.machine_status;
    const ft = latestLiveStatus.failure_type;
    const risk = latestLiveStatus.failure_risk;

    const localizedRec = generate_alert_message("MAINTENANCE_REQUIRED", currentLang, latestLiveStatus, {
        risk: risk,
        failure_type: ft,
        severity: st
    });

    recEl.textContent = localizedRec;
}

function updateAlertBannerUI() {
    const bannerEl = document.getElementById("dashAlertBanner");
    const bannerText = document.getElementById("dashAlertText");
    const bannerIcon = document.getElementById("dashAlertIcon");

    if (!bannerEl || !bannerText) return;

    const st = latestLiveStatus.machine_status;
    const ft = latestLiveStatus.failure_type || "None";
    const risk = Math.round(latestLiveStatus.failure_risk);

    bannerEl.className = "glass-card alert-banner-card";

    if (st === "NORMAL") {
        bannerText.textContent = generate_alert_message("NORMAL", currentLang, latestLiveStatus);
        if (bannerIcon) bannerIcon.className = "fa-solid fa-circle-check";
    } else if (st === "WARNING") {
        bannerEl.classList.add("banner-warning");
        if (bannerIcon) bannerIcon.className = "fa-solid fa-triangle-exclamation";
        bannerText.textContent = generate_alert_message("WARNING", currentLang, latestLiveStatus, { risk, failure_type: ft });
    } else {
        bannerEl.classList.add("banner-critical");
        if (bannerIcon) bannerIcon.className = "fa-solid fa-circle-radiation";
        bannerText.textContent = generate_alert_message("CRITICAL", currentLang, latestLiveStatus, { risk, failure_type: ft });
    }
}

function updateDashboardTable(history) {
    const tbody = document.getElementById("dashTableBody");
    if (!tbody) return;

    const recent = [...history].reverse().slice(0, 5);
    tbody.innerHTML = recent.map(r => {
        return `
            <tr>
                <td>${formatTime(r.timestamp || r.simulated_at)}</td>
                <td style="color: #f97316;">${parseFloat(r.temperature).toFixed(1)}</td>
                <td style="color: #8b5cf6;">${parseFloat(r.vibration).toFixed(2)}</td>
                <td style="color: #06b6d4;">${parseFloat(r.current).toFixed(2)}</td>
                <td style="color: #3b82f6;">${parseFloat(r.pressure).toFixed(2)}</td>
            </tr>
        `;
    }).join("");
}

function updateSensorMonitorUI() {
    const updateSensorCard = (key, unit, elPrefix, warnThreshold) => {
        const st = sensorStats[key];
        const avg = st.count > 0 ? (st.sum / st.count) : st.current;
        
        const valEl = document.getElementById(`deep${elPrefix}Val`);
        const avgEl = document.getElementById(`deep${elPrefix}Avg`);
        const maxEl = document.getElementById(`deep${elPrefix}Max`);
        const minEl = document.getElementById(`deep${elPrefix}Min`);
        const samEl = document.getElementById(`deep${elPrefix}Samples`);
        const tagEl = document.getElementById(`deep${elPrefix}Tag`);

        if (valEl) valEl.textContent = st.current.toFixed(key === "vib" || key === "pres" ? 2 : 1);
        if (avgEl) avgEl.textContent = `${avg.toFixed(2)} ${unit}`;
        if (maxEl) maxEl.textContent = `${(st.max === -999 ? st.current : st.max).toFixed(2)} ${unit}`;
        if (minEl) minEl.textContent = `${(st.min === 999 ? st.current : st.min).toFixed(2)} ${unit}`;
        if (samEl) samEl.textContent = st.count;

        if (tagEl) {
            if (st.current > warnThreshold) {
                tagEl.className = "status-indicator-tag tag-warning";
                tagEl.textContent = t("status_warning");
            } else {
                tagEl.className = "status-indicator-tag tag-normal";
                tagEl.textContent = t("status_normal");
            }
        }
    };

    updateSensorCard("temp", "°C", "Temp", 80.0);
    updateSensorCard("vib",  "mm/s", "Vib", 4.0);
    updateSensorCard("curr", "A", "Curr", 22.0);
    updateSensorCard("pres", "bar", "Pres", 6.0);
}

function updateDeepCharts() {
    if (!telemetryHistory || telemetryHistory.length === 0) return;
    const labels = telemetryHistory.map(h => formatTime(h.timestamp || h.simulated_at));

    if (deepTempChart) {
        deepTempChart.data.labels = labels;
        deepTempChart.data.datasets[0].data = telemetryHistory.map(h => h.temperature);
        deepTempChart.update("none");
        document.getElementById("chartCurrentTemp").textContent = `${latestLiveStatus.temperature.toFixed(1)} °C`;
        document.getElementById("chartAvgTemp").textContent = `${(sensorStats.temp.count ? (sensorStats.temp.sum/sensorStats.temp.count) : 52).toFixed(1)} °C`;
    }

    if (deepVibChart) {
        deepVibChart.data.labels = labels;
        deepVibChart.data.datasets[0].data = telemetryHistory.map(h => h.vibration);
        deepVibChart.update("none");
        document.getElementById("chartCurrentVib").textContent = `${latestLiveStatus.vibration.toFixed(2)} mm/s`;
        document.getElementById("chartAvgVib").textContent = `${(sensorStats.vib.count ? (sensorStats.vib.sum/sensorStats.vib.count) : 1.8).toFixed(2)} mm/s`;
    }

    if (deepCurrChart) {
        deepCurrChart.data.labels = labels;
        deepCurrChart.data.datasets[0].data = telemetryHistory.map(h => h.current);
        deepCurrChart.update("none");
        document.getElementById("chartCurrentCurr").textContent = `${latestLiveStatus.current.toFixed(2)} A`;
        document.getElementById("chartAvgCurr").textContent = `${(sensorStats.curr.count ? (sensorStats.curr.sum/sensorStats.curr.count) : 10.2).toFixed(2)} A`;
    }

    if (deepPresChart) {
        deepPresChart.data.labels = labels;
        deepPresChart.data.datasets[0].data = telemetryHistory.map(h => h.pressure);
        deepPresChart.update("none");
        document.getElementById("chartCurrentPres").textContent = `${latestLiveStatus.pressure.toFixed(2)} bar`;
        document.getElementById("chartAvgPres").textContent = `${(sensorStats.pres.count ? (sensorStats.pres.sum/sensorStats.pres.count) : 4.0).toFixed(2)} bar`;
    }
}

function updateFullHistoryTable(history) {
    const tbody = document.getElementById("fullHistoryTableBody");
    if (!tbody) return;

    const recent = [...history].reverse();
    tbody.innerHTML = recent.map(r => {
        const status = (r.machine_status || "NORMAL").toUpperCase();
        const risk = parseFloat(r.failure_risk_percent || 0).toFixed(1);
        const health = parseFloat(r.machine_health_score || 100).toFixed(1);

        let statusClass = "text-green";
        if (status === "WARNING") statusClass = "text-amber";
        if (status === "CRITICAL") statusClass = "text-red";

        let localizedStatus = t("status_" + status.toLowerCase());

        return `
            <tr>
                <td>${r.timestamp || r.simulated_at}</td>
                <td>${parseFloat(r.temperature).toFixed(1)}</td>
                <td>${parseFloat(r.vibration).toFixed(2)}</td>
                <td>${parseFloat(r.current).toFixed(2)}</td>
                <td>${parseFloat(r.pressure).toFixed(2)}</td>
                <td>${risk}%</td>
                <td>${health}%</td>
                <td class="${statusClass}"><strong>${localizedStatus}</strong></td>
            </tr>
        `;
    }).join("");
}

function filterHistoryTable() {
    const searchVal = (document.getElementById("historySearchInput")?.value || "").toLowerCase();
    const filterStatus = document.getElementById("historyStatusFilter")?.value || "ALL";

    const rows = document.querySelectorAll("#fullHistoryTableBody tr");
    rows.forEach(row => {
        const text = row.innerText.toLowerCase();
        const matchSearch = text.includes(searchVal);
        const matchStatus = (filterStatus === "ALL") || text.includes(filterStatus.toLowerCase());
        row.style.display = (matchSearch && matchStatus) ? "" : "none";
    });
}

// =============================================================================
// DYNAMIC MULTILINGUAL ALERT & PREDICTIVE VOICE WARNING SYSTEM
// =============================================================================
function checkAndTriggerPredictiveAlerts() {
    const st = latestLiveStatus.machine_status;
    const ft = latestLiveStatus.failure_type || "None";
    const risk = Math.round(latestLiveStatus.failure_risk);
    const now = Date.now();

    updateAlertBannerUI();

    if (st === "NORMAL") {
        if (lastAlertState.status !== "NORMAL") {
            lastAlertState = { status: "NORMAL", failure_type: "None", risk: risk, timestamp: now };
        }
        return;
    }

    const isNewSeverity = (st === "CRITICAL" && lastAlertState.status !== "CRITICAL") ||
                          (st === "WARNING" && lastAlertState.status === "NORMAL");
    const isNewFailureType = (ft !== "None" && ft !== lastAlertState.failure_type);
    const isEscalatedRisk = (risk >= lastAlertState.risk + 20) && (now - lastAlertState.timestamp > 45000);

    if (isNewSeverity || isNewFailureType || isEscalatedRisk) {
        lastAlertState = {
            status: st,
            failure_type: ft,
            risk: risk,
            timestamp: now
        };

        triggerEmergencyPredictiveWarning(st, ft, risk);
    }
}

function triggerEmergencyPredictiveWarning(severity, failureType, risk) {
    if (severity === "CRITICAL") {
        playCriticalAlarmSound();
    } else {
        playWarningChime();
    }

    const announcementText = generate_alert_message(severity, currentLang, latestLiveStatus, {
        risk: risk,
        failure_type: failureType,
        severity: severity
    });

    const dashResp = document.getElementById("dashVaResponseText");
    if (dashResp) {
        dashResp.textContent = `"${announcementText}"`;
    }

    addAlertEntryToDeck(severity, failureType, risk, announcementText);

    setTimeout(() => {
        speakResponse(announcementText);
    }, 600);
}

function addAlertEntryToDeck(severity, failureType, risk, message) {
    const alertRecord = {
        id: Date.now(),
        severity: severity,
        failureType: failureType,
        risk: risk,
        alertType: severity,
        sensorData: { ...latestLiveStatus },
        experiment_id: latestLiveStatus.experiment_id,
        timestamp: new Date().toLocaleTimeString()
    };

    alertsHistoryBuffer.unshift(alertRecord);

    const badge = document.getElementById("sidebarAlertCount");
    if (badge) badge.textContent = alertsHistoryBuffer.length;

    renderAllAlertCards();
}

function renderAllAlertCards() {
    const container = document.getElementById("fullAlertsContainer");
    if (!container) return;

    if (alertsHistoryBuffer.length === 0) {
        container.innerHTML = `
            <div class="glass-card alert-full-card alert-state-info">
                <div class="alert-badge-icon"><i class="fa-solid fa-circle-check"></i></div>
                <div class="alert-info-content">
                    <div class="alert-headline">${t("alert_sys_initialized")}</div>
                    <div class="alert-detail">${t("alert_sys_initialized_desc")}</div>
                    <div class="alert-timestamp-line">${new Date().toLocaleTimeString()}</div>
                </div>
            </div>
        `;
        return;
    }

    container.innerHTML = alertsHistoryBuffer.map(alert => {
        const alertClass = alert.severity === "CRITICAL" ? "alert-state-critical" : "alert-state-warning";
        const iconClass = alert.severity === "CRITICAL" ? "fa-circle-radiation" : "fa-triangle-exclamation";
        
        const localizedMsg = generate_alert_message(alert.alertType, currentLang, alert.sensorData, {
            risk: alert.risk,
            failure_type: alert.failureType,
            severity: alert.severity
        });

        let headline = "";
        if (alert.severity === "CRITICAL") {
            headline = currentLang === "te"
                ? `అత్యవసర ముందస్తు హెచ్చరిక: ${alert.failureType} (${alert.risk}% ప్రమాదం)`
                : currentLang === "hi"
                ? `अति आवश्यक अलर्ट: ${alert.failureType} (${alert.risk}% जोखिम)`
                : `CRITICAL PREDICTIVE ALERT: ${alert.failureType} (${alert.risk}% Risk)`;
        } else {
            headline = currentLang === "te"
                ? `ముందస్తు హెచ్చరిక: ${alert.failureType} (${alert.risk}% ప్రమాదం)`
                : currentLang === "hi"
                ? `चेतावनी: ${alert.failureType} (${alert.risk}% जोखिम)`
                : `PREDICTIVE WARNING: ${alert.failureType} (${alert.risk}% Risk)`;
        }

        const safeReplay = localizedMsg.replace(/"/g, '&quot;').replace(/'/g, "\\'");

        return `
            <div class="glass-card alert-full-card ${alertClass}">
                <div class="alert-badge-icon"><i class="fa-solid ${iconClass}"></i></div>
                <div class="alert-info-content">
                    <div class="alert-headline">${escapeHtml(headline)}</div>
                    <div class="alert-detail">${escapeHtml(localizedMsg)}</div>
                    <div class="alert-timestamp-line">
                        <span>${alert.timestamp} • Machine: CNC Milling - 01 (${alert.experiment_id || 'EXP 01'})</span>
                        <button class="btn-replay-speech" onclick="speakResponse('${safeReplay}')" title="Play Voice in selected language">
                            <i class="fa-solid fa-volume-high"></i>
                        </button>
                    </div>
                </div>
            </div>
        `;
    }).join("");
}

function clearAlertHistory() {
    alertsHistoryBuffer = [];
    const badge = document.getElementById("sidebarAlertCount");
    if (badge) badge.textContent = "0";
    renderAllAlertCards();
}

// =============================================================================
// HUGGING FACE WHISPER SPEECH-TO-TEXT & AUDIO RECORDING ENGINE
// =============================================================================
async function toggleVoiceRecognition() {
    if (isRecordingAudio) {
        await stopWhisperRecordingAndTranscribe();
        return;
    }

    if (window.speechSynthesis) {
        window.speechSynthesis.cancel();
    }

    await startWhisperRecording();
}

async function startWhisperRecording() {
    try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            alert("Microphone access is not supported by your browser.");
            return;
        }

        mediaStream = await navigator.mediaDevices.getUserMedia({ 
            audio: {
                channelCount: 1,
                sampleRate: 16000,
                echoCancellation: true,
                noiseSuppression: true
            } 
        });

        const AudioCtxClass = window.AudioContext || window.webkitAudioContext;
        audioRecordContext = new AudioCtxClass({ sampleRate: 16000 });
        
        const source = audioRecordContext.createMediaStreamSource(mediaStream);
        scriptProcessorNode = audioRecordContext.createScriptProcessor(4096, 1, 1);
        audioChunks = [];

        scriptProcessorNode.onaudioprocess = (e) => {
            if (!isRecordingAudio) return;
            const channelData = e.inputBuffer.getChannelData(0);
            audioChunks.push(new Float32Array(channelData));
        };

        source.connect(scriptProcessorNode);
        scriptProcessorNode.connect(audioRecordContext.destination);

        isRecordingAudio = true;
        updateAllMicStates(true);

        const listeningText = currentLang === "te"
            ? "వింటోంది... మాట్లాడండి, పూర్తయ్యాక మైక్ మళ్లీ నొక్కండి (Whisper STT)..."
            : currentLang === "hi"
            ? "सुन रहा हूँ... बोलिए, समाप्त होने पर पुनः माइक दबाएं (Whisper STT)..."
            : "Listening... Speak now, click microphone when done (Whisper STT)...";

        const preview = document.getElementById("voiceInterimPreview");
        if (preview) {
            preview.style.display = "block";
            preview.textContent = listeningText;
        }

        const dashResp = document.getElementById("dashVaResponseText");
        if (dashResp) {
            dashResp.textContent = `"${listeningText}"`;
        }

    } catch (err) {
        console.error("[PREDICTX MIC ERROR]", err);
        isRecordingAudio = false;
        updateAllMicStates(false);
        const errMsg = currentLang === "te"
            ? "మైక్రోఫోన్ అనుమతి నిరాకరించబడింది. దయచేసి బ్రౌజర్ సెట్టింగ్స్‌లో మైక్రోఫోన్ అనుమతించండి."
            : currentLang === "hi"
            ? "माइक्रोफ़ोन अनुमति अस्वीकृत। कृपया ब्राउज़र सेटिंग्स में माइक्रोफ़ोन की अनुमति दें।"
            : "Microphone permission denied. Please allow microphone access in your browser address bar.";
        alert(errMsg);
    }
}

async function stopWhisperRecordingAndTranscribe() {
    if (!isRecordingAudio) return;
    isRecordingAudio = false;
    updateAllMicStates(false);

    const transcribingText = currentLang === "te"
        ? "Whisper AI విశ్లేషిస్తోంది..."
        : currentLang === "hi"
        ? "Whisper AI पहचान कर रहा है..."
        : "Transcribing with Whisper AI (openai/whisper-small)...";

    const preview = document.getElementById("voiceInterimPreview");
    if (preview) {
        preview.style.display = "block";
        preview.textContent = transcribingText;
    }
    const dashResp = document.getElementById("dashVaResponseText");
    if (dashResp) {
        dashResp.textContent = `"${transcribingText}"`;
    }

    try {
        if (scriptProcessorNode) scriptProcessorNode.disconnect();
        if (mediaStream) {
            mediaStream.getTracks().forEach(track => track.stop());
        }
        if (audioRecordContext && audioRecordContext.state !== 'closed') {
            audioRecordContext.close();
        }

        let totalLength = 0;
        for (let chunk of audioChunks) {
            totalLength += chunk.length;
        }

        if (totalLength < 1600) {
            const emptyMsg = currentLang === "te"
                ? "రికార్డింగ్ చాలా తక్కువగా ఉంది. దయచేసి మైక్ నొక్కి స్పష్టంగా మాట్లాడండి."
                : currentLang === "hi"
                ? "रिकॉर्डिंग बहुत छोटी थी। कृपया स्पष्ट बोलें।"
                : "Recording was too short. Please speak clearly into your microphone.";
            if (preview) preview.textContent = emptyMsg;
            if (dashResp) dashResp.textContent = `"${emptyMsg}"`;
            setTimeout(() => { if (!isRecordingAudio) preview.style.display = "none"; }, 3500);
            return;
        }

        const mergedFloat32 = new Float32Array(totalLength);
        let offset = 0;
        for (let chunk of audioChunks) {
            mergedFloat32.set(chunk, offset);
            offset += chunk.length;
        }

        const wavBlob = encodeWAV(mergedFloat32, 16000);

        const formData = new FormData();
        formData.append("file", wavBlob, "voice_command.wav");
        formData.append("language", currentLang);

        const res = await fetch("/api/voice-transcribe", {
            method: "POST",
            body: formData
        });

        const data = await res.json();

        if (data.status === "success" && data.text) {
            const recognized = data.text.trim();
            if (preview) {
                preview.style.display = "block";
                preview.textContent = `"${recognized}"`;
            }
            if (dashResp) {
                dashResp.textContent = `"${recognized}"`;
            }
            const textInput = document.getElementById("voiceTextInput");
            if (textInput) {
                textInput.value = recognized;
            }

            processVoiceCommand(recognized, true);

        } else {
            const msg = data.message || "Could not recognize speech. Please try speaking again.";
            if (preview) preview.textContent = msg;
            if (dashResp) dashResp.textContent = `"${msg}"`;
            setTimeout(() => { if (!isRecordingAudio) preview.style.display = "none"; }, 4000);
        }

    } catch (err) {
        console.error("[PREDICTX WHISPER STT FETCH ERROR]:", err);
        const errMsg = "Speech recognition service error. Please try again.";
        if (preview) preview.textContent = errMsg;
        if (dashResp) dashResp.textContent = `"${errMsg}"`;
    }
}

function encodeWAV(samples, sampleRate) {
    const buffer = new ArrayBuffer(44 + samples.length * 2);
    const view = new DataView(buffer);

    writeString(view, 0, 'RIFF');
    view.setUint32(4, 36 + samples.length * 2, true);
    writeString(view, 8, 'WAVE');

    writeString(view, 12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);

    writeString(view, 36, 'data');
    view.setUint32(40, samples.length * 2, true);

    let index = 44;
    for (let i = 0; i < samples.length; i++) {
        let s = Math.max(-1, Math.min(1, samples[i]));
        view.setInt16(index, s < 0 ? s * 0x8000 : s * 0x7FFF, true);
        index += 2;
    }

    return new Blob([view], { type: 'audio/wav' });
}

function writeString(view, offset, string) {
    for (let i = 0; i < string.length; i++) {
        view.setUint8(offset + i, string.charCodeAt(i));
    }
}

function updateAllMicStates(listening) {
    const dashMicBtn = document.getElementById("dashVaMicBtn");
    const dashStatus = document.getElementById("dashVaStatusLabel");
    if (dashMicBtn) {
        if (listening) dashMicBtn.classList.add("listening");
        else dashMicBtn.classList.remove("listening");
    }
    if (dashStatus) {
        dashStatus.textContent = listening ? t("va_status_listening") : t("va_status_ready");
    }

    const hubMicBtn = document.getElementById("voiceHubMicBtn");
    const hubStatus = document.getElementById("voiceHubStatusText");
    if (hubMicBtn) {
        if (listening) hubMicBtn.classList.add("listening");
        else hubMicBtn.classList.remove("listening");
    }
    if (hubStatus) {
        hubStatus.textContent = listening ? t("va_status_listening") : t("va_status_ready");
    }
}

function handleVoiceInputKey(e) {
    if (e.key === "Enter") {
        submitTextQuery();
    }
}

function submitTextQuery() {
    const input = document.getElementById("voiceTextInput");
    if (!input || !input.value.trim()) return;
    const q = input.value.trim();
    input.value = "";
    processVoiceCommand(q, false);
}

function sendVoiceQuery(queryText) {
    processVoiceCommand(queryText, false);
}

// =============================================================================
// GOOGLE GEMINI 2.0 FLASH LIVE INTERACTIVE AI ASSISTANT & AUDIO8 TTS
// =============================================================================

async function processVoiceCommand(userInput, isVoiceOrigin = false) {
    const query = (userInput || "").trim();
    if (!query) return;

    const dashResp = document.getElementById("dashVaResponseText");
    const thinkingText = currentLang === "te"
        ? "విశ్లేషిస్తోంది..."
        : currentLang === "hi"
        ? "विश्लेषण कर रहा हूँ..."
        : "Analyzing live telemetry...";

    if (dashResp) dashResp.textContent = `"${thinkingText}"`;

    let responseText = "";
    let isGeminiSource = false;

    try {
        const res = await fetch("/api/ai/query", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                query: query,
                language: currentLang
            })
        });

        if (res.ok) {
            const data = await res.json();
            if (data.status === "success" && data.response) {
                responseText = data.response.trim();
                isGeminiSource = Boolean(data.gemini_active);
            }
        }
    } catch (err) {
        console.warn("[PREDICTX AI QUERY NETWORK ERROR]:", err);
    }

    if (!responseText) {
        responseText = evaluateLocalRuleDiagnostics(query);
    }

    if (dashResp) dashResp.textContent = `"${responseText}"`;

    addConversationRecord(userInput, responseText, isVoiceOrigin, isGeminiSource);

    speakResponse(responseText);
}

function evaluateLocalRuleDiagnostics(userInput) {
    const query = userInput.toLowerCase();
    const temp = latestLiveStatus.temperature.toFixed(1);
    const vib  = latestLiveStatus.vibration.toFixed(2);
    const curr = latestLiveStatus.current.toFixed(2);
    const pres = latestLiveStatus.pressure.toFixed(2);
    const health = Math.round(latestLiveStatus.machine_health);
    const risk = Math.round(latestLiveStatus.failure_risk);
    const status = latestLiveStatus.machine_status;
    const toolCond = latestLiveStatus.tool_condition;
    const expId = latestLiveStatus.experiment_id;
    const proc = latestLiveStatus.machining_process;

    if (query.includes("health") || query.includes("how is") || query.includes("operating") || query.includes("status") || query.includes("condition") || query.includes("పరిస్థితి") || query.includes("ఆరోగ్యం") || query.includes("ఎలా") || query.includes("బాగుందా") || query.includes("హెల్త్") || query.includes("యంత్రం") || query.includes("स्वास्थ्य") || query.includes("कैसी") || query.includes("हालत") || query.includes("स्थिति") || query.includes("मशीन")) {
        if (currentLang === "te") return `యంత్రం ఆరోగ్యం ప్రస్తుతం ${health}% గా ఉంది. ఆపరేటింగ్ స్థితి: ${t("status_" + status.toLowerCase())}. ${status === "NORMAL" ? "అన్ని మోటార్లు మరియు విడిభాగాలు సాధారణంగా పనిచేస్తున్నాయి." : "హెచ్చరికలు గుర్తించబడ్డాయి."}`;
        if (currentLang === "hi") return `मशीन का स्वास्थ्य वर्तमान में ${health}% है। परिचालन स्थिति: ${t("status_" + status.toLowerCase())} है। ${status === "NORMAL" ? "सभी घटक सामान्य रूप से कार्य कर रहे हैं।" : "निरीक्षण की आवश्यकता है।"}`;
        return `Machine health is currently at ${health}% with an operational status of ${status}. ${status === "NORMAL" ? "All CNC motor components are operating smoothly." : "Attention is required."}`;
    }

    if (query.includes("risk") || query.includes("failure") || query.includes("fail") || query.includes("breakdown") || query.includes("రిస్క్") || query.includes("ప్రమాదం") || query.includes("వైఫల్యం") || query.includes("ఫెయిల్") || query.includes("ఫెయిల్యూర్") || query.includes("जोखिम") || query.includes("खतरा") || query.includes("विफलता") || query.includes("फेल")) {
        if (currentLang === "te") return `ప్రస్తుత వైఫల్య ప్రమాదం ${risk}% గా అంచనా వేయబడింది. ${risk > 30 ? "ముందస్తు రక్షణ చర్యలు అవసరం." : "ప్రమాదం పూర్తిగా సురక్షిత పరిమితుల్లో ఉంది."}`;
        if (currentLang === "hi") return `वर्तमान विफलता जोखिम ${risk}% अनुमानित है। ${risk > 30 ? "निवारक उपाय आवश्यक हैं।" : "जोखिम न्यूनतम एवं सुरक्षित है।"}`;
        return `The evaluated failure risk is ${risk}%. ${risk > 30 ? "Preventive actions recommended." : "Risk is currently within safe operating limits."}`;
    }

    if (query.includes("maintenance") || query.includes("advice") || query.includes("service") || query.includes("repair") || query.includes("recommend") || query.includes("నిర్వహణ") || query.includes("సలహా") || query.includes("రక్షణ") || query.includes("సర్వీస్") || query.includes("రకరవావ్") || query.includes("रखरखाव") || query.includes("सलाह") || query.includes("सर्विस") || query.includes("मरम्मत")) {
        return generate_alert_message("MAINTENANCE_REQUIRED", currentLang, latestLiveStatus, {
            risk: risk,
            failure_type: latestLiveStatus.failure_type,
            severity: status
        });
    }

    if (query.includes("sensor") || query.includes("readings") || query.includes("values") || query.includes("telemetry") || query.includes("all") || query.includes("సెన్సార్") || query.includes("విలువలు") || query.includes("రీడింగ్") || query.includes("సెంసార్") || query.includes("డేటా") || query.includes("सेंसर") || query.includes("रीडिंग") || query.includes("मान") || query.includes("सभी")) {
        if (currentLang === "te") return `తాజా CNC సెన్సార్ రీడింగ్‌లు: ఉష్ణోగ్రత ${temp} డిగ్రీల సెల్సియస్, వైబ్రేషన్ ${vib} mm/s, మోటార్ కరెంట్ ${curr} ఆంపియర్లు, క్లాంపింగ్ ప్రెజర్ ${pres} బార్.`;
        if (currentLang === "hi") return `नवीनतम CNC सेंसर रीडिंग: तापमान ${temp} °C, कंपन ${vib} mm/s, स्पिंडल करंट ${curr} A, और क्लैंप दबाव ${pres} bar है।`;
        return `Latest CNC Sensor Telemetry: Temperature is ${temp}°C, Vibration RMS is ${vib} mm/s, Spindle Current is ${curr} A, and Clamping Pressure is ${pres} bar.`;
    }

    if (query.includes("tool") || query.includes("cutter") || query.includes("blade") || query.includes("wear") || query.includes("టూల్") || query.includes("కట్టర్") || query.includes("బ్లేడ్") || query.includes("అరుగుదల") || query.includes("टूल") || query.includes("कटर") || query.includes("घिसाव")) {
        if (currentLang === "te") return `కట్టింగ్ టూల్ స్థితి: ${toolCond === 'unworn' ? 'కొత్తది (ఆరోగ్యకరమైనది / అరుగుదల లేదు)' : 'అరిగిపోయినది (తీవ్రమైన టూల్ వేర్ గుర్తించబడింది)'}. ప్రయోగం: ${expId}.`;
        if (currentLang === "hi") return `कटिंग टूल की स्थिति: ${toolCond === 'unworn' ? 'अप्रयुक्त (स्वस्थ / कोई घिसाव नहीं)' : 'घिसा हुआ (गंभीर टूल घिसाव देखा गया)'}। प्रयोग: ${expId}।`;
        return `Cutting Tool Condition is ${toolCond.toUpperCase()} (${toolCond === 'unworn' ? 'Healthy / No wear detected' : 'Severe flank wear & chattering detected'}) during ${expId}.`;
    }

    if (currentLang === "te") return `CNC యంత్రం రీడింగ్‌లు: ఉష్ణోగ్రత ${temp}°C, వైబ్రేషన్ ${vib} mm/s, కరెంట్ ${curr} A, పీడనం ${pres} bar. స్థితి: ${t("status_" + status.toLowerCase())}. ప్రయోగం: ${expId} (${proc}).`;
    if (currentLang === "hi") return `CNC मशीन टेलीमेट्री: तापमान ${temp}°C, कंपन ${vib} mm/s, करंट ${curr} A, दबाव ${pres} bar. स्थिति: ${t("status_" + status.toLowerCase())}. प्रयोग: ${expId} (${proc})।`;
    return `CNC Machine Telemetry: Temp is ${temp}°C, Vibration is ${vib} mm/s, Current is ${curr} A, Pressure is ${pres} bar. Status is ${status} in ${expId} (${proc}).`;
}

function addConversationRecord(userQuery, aiResponse, isVoice, isGemini = false) {
    const timeStr = new Date().toLocaleTimeString();
    const entry = {
        id: Date.now(),
        timestamp: timeStr,
        userQuery: userQuery,
        aiResponse: aiResponse,
        isGemini: isGemini,
        telemetry: {
            health: Math.round(latestLiveStatus.machine_health),
            risk: Math.round(latestLiveStatus.failure_risk),
            temp: latestLiveStatus.temperature.toFixed(1),
            status: latestLiveStatus.machine_status
        }
    };

    voiceSessionHistory.push(entry);

    const countBadge = document.getElementById("voiceHistoryCount");
    if (countBadge) countBadge.textContent = `${voiceSessionHistory.length} Exchanges`;

    const feed = document.getElementById("voiceChatHistoryFeed");
    const emptyState = document.getElementById("voiceChatEmptyState");
    if (emptyState) emptyState.style.display = "none";

    if (feed) {
        const safeRespText = aiResponse.replace(/"/g, '&quot;').replace(/'/g, "\\'");
        const badgeLabel = isGemini ? '<i class="fa-solid fa-brain" style="color: #38bdf8;"></i> Google Gemini 2.0 Flash' : '<i class="fa-solid fa-robot" style="color: #38bdf8;"></i> PredictX AI';
        const html = `
            <!-- User Question -->
            <div class="chat-bubble chat-bubble-user">
                <div class="bubble-content">
                    ${isVoice ? '<i class="fa-solid fa-microphone"></i> ' : '<i class="fa-solid fa-comment"></i> '}
                    ${escapeHtml(userQuery)}
                </div>
                <div class="bubble-meta">
                    <span>${timeStr}</span>
                </div>
            </div>

            <!-- AI Answer -->
            <div class="chat-bubble chat-bubble-ai">
                <div class="bubble-content">
                    <div style="font-weight: 700; color: #38bdf8; margin-bottom: 0.25rem;">
                        ${badgeLabel}
                    </div>
                    <div>${escapeHtml(aiResponse)}</div>
                    
                    <div class="telemetry-snapshot-pill">
                        <span>Status: ${entry.telemetry.status}</span> • 
                        <span>Health: ${entry.telemetry.health}%</span> • 
                        <span>Temp: ${entry.telemetry.temp}°C</span>
                        <button class="btn-replay-speech" onclick="speakResponse('${safeRespText}')" title="Replay voice audio">
                            <i class="fa-solid fa-volume-high"></i>
                        </button>
                    </div>
                </div>
                <div class="bubble-meta">
                    <span>PredictX Engine • ${timeStr}</span>
                </div>
            </div>
        `;

        feed.insertAdjacentHTML("beforeend", html);
        feed.scrollTop = feed.scrollHeight;
    }
}

function clearVoiceChatHistory() {
    voiceSessionHistory = [];
    const countBadge = document.getElementById("voiceHistoryCount");
    if (countBadge) countBadge.textContent = "0 Exchanges";

    const feed = document.getElementById("voiceChatHistoryFeed");
    if (feed) {
        feed.innerHTML = `
            <div class="chat-empty-state" id="voiceChatEmptyState">
                <i class="fa-solid fa-microphone-slash"></i>
                <p>${t("msg_no_voice_history")}</p>
            </div>
        `;
    }
}

function escapeHtml(text) {
    const div = document.createElement("div");
    div.innerText = text;
    return div.innerHTML;
}

function speakResponse(text) {
    const chk = document.getElementById("chkAudioFeedback");
    if (chk && !chk.checked) return;
    if (!('speechSynthesis' in window)) return;

    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.95;
    utterance.pitch = 1.0;

    let targetLocale = "en-IN";
    if (currentLang === "te") targetLocale = "te-IN";
    else if (currentLang === "hi") targetLocale = "hi-IN";
    else targetLocale = "en-IN";

    utterance.lang = targetLocale;

    const matchedVoice = getBestVoiceForLanguage(targetLocale);
    if (matchedVoice) {
        utterance.voice = matchedVoice;
        console.log(`[PREDICTX AUDIO8 TTS] Speaking via voice: ${matchedVoice.name} (${matchedVoice.lang}) for locale: ${targetLocale}`);
    } else {
        console.log(`[PREDICTX AUDIO8 TTS] Default voice fallback for locale: ${targetLocale}`);
    }

    window.speechSynthesis.speak(utterance);
}

// =============================================================================
// GEMINI API KEY SETTINGS HANDLERS
// =============================================================================
async function checkGeminiStatus() {
    try {
        const res = await fetch("/api/settings/gemini-status");
        if (!res.ok) return;
        const data = await res.json();
        const badge = document.getElementById("badgeGeminiStatus");

        if (badge) {
            if (data.has_api_key) {
                badge.innerHTML = `<span style="color: #4ade80;"><i class="fa-solid fa-circle-check"></i> Google Gemini 2.0 Flash: ACTIVE (${data.masked_key})</span>`;
            } else {
                badge.innerHTML = `<span style="color: #94a3b8;"><i class="fa-solid fa-circle-dot"></i> Gemini Key not configured (Using Local Expert Engine)</span>`;
            }
        }
    } catch (e) {
        console.warn("Could not fetch Gemini status:", e);
    }
}

async function saveGeminiApiKey() {
    const input = document.getElementById("inputGeminiApiKey");
    const key = (input ? input.value : "").trim();
    const badge = document.getElementById("badgeGeminiStatus");

    if (badge) badge.innerHTML = `<span style="color: #38bdf8;"><i class="fa-solid fa-spinner fa-spin"></i> Validating & saving Gemini API Key...</span>`;

    try {
        const res = await fetch("/api/settings/gemini-key", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ api_key: key, action: "save" })
        });
        const data = await res.json();
        alert(data.message);
        if (input) input.value = "";
        checkGeminiStatus();
    } catch (e) {
        alert("Failed to save Gemini API key: " + e.message);
    }
}

async function testGeminiApiKey() {
    const input = document.getElementById("inputGeminiApiKey");
    const key = (input ? input.value : "").trim();
    const badge = document.getElementById("badgeGeminiStatus");

    if (badge) badge.innerHTML = `<span style="color: #38bdf8;"><i class="fa-solid fa-spinner fa-spin"></i> Testing Gemini 2.0 Flash connection...</span>`;

    try {
        const res = await fetch("/api/settings/gemini-key", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ api_key: key, action: "test" })
        });
        const data = await res.json();
        alert(data.message);
        checkGeminiStatus();
    } catch (e) {
        alert("Test failed: " + e.message);
    }
}

// =============================================================================
// SIMULATOR SPEED CONTROLS
// =============================================================================
async function setSpeed(intervalSec, btnEl) {
    document.querySelectorAll(".btn-speed").forEach(b => b.classList.remove("active"));
    if (btnEl) btnEl.classList.add("active");

    try {
        await fetch("/api/simulator/control", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "speed", interval: intervalSec })
        });
        startTelemetryPolling(intervalSec * 1000);
    } catch (err) {
        console.error("Failed to update simulator speed:", err);
    }
}
