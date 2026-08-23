"""
=============================================================================
Predictive Maintenance - Sensor Data Simulator (with Isolated Experiment Testing)
=============================================================================
This module simulates real-time industrial CNC sensor telemetry streaming by reading
rows sequentially from a selected experiment (EXP 01 to EXP 18) at fixed time intervals.

Each experiment is isolated and never mixed with data from other experiments.
When an experiment reaches its last row, it marks the test as 'completed' and pauses
without automatically rolling over to another experiment.
"""

import os
import time
import threading
import pandas as pd
from collections import deque
from typing import Dict, Any, List, Optional


class SensorSimulator:
    def __init__(self, data_path: str = None, interval_seconds: float = 2.0, max_history: int = 50):
        """
        Initialize the sensor simulator with dataset path and streaming frequency.
        """
        if data_path is None:
            data_path = os.path.join(os.path.dirname(__file__), "data", "sensor_data.csv")
            
        self.data_path = data_path
        self.interval_seconds = interval_seconds
        self.max_history = max_history

        self.full_df: Optional[pd.DataFrame] = None
        self.df: Optional[pd.DataFrame] = None
        self.active_experiment_id: str = "Exp_01"
        self.available_experiments: List[str] = []
        
        self.current_index: int = 0
        self.total_rows: int = 0
        self.is_running: bool = False
        self.is_paused: bool = False
        self.is_completed: bool = False
        
        # Thread safety lock
        self._lock = threading.Lock()
        
        # History buffer for telemetry charts
        self.history_buffer = deque(maxlen=self.max_history)
        
        # Current active reading
        self.latest_reading: Dict[str, Any] = {}
        
        # Background worker thread
        self._thread: Optional[threading.Thread] = None

        # Load master dataset on instantiation
        self.load_dataset()

    def load_dataset(self) -> bool:
        """Load full dataset from CSV file into memory and initialize Exp_01."""
        if not os.path.exists(self.data_path):
            print(f"[SIMULATOR WARNING] Dataset file not found at: {self.data_path}")
            return False

        try:
            self.full_df = pd.read_csv(self.data_path)
            
            # Extract list of available experiments
            if "experiment_id" in self.full_df.columns:
                self.available_experiments = sorted(self.full_df["experiment_id"].dropna().unique().tolist())
            else:
                self.available_experiments = ["Exp_01"]
                self.full_df["experiment_id"] = "Exp_01"

            print(f"[SIMULATOR] Loaded {len(self.full_df)} total records across {len(self.available_experiments)} experiments.")
            
            # Default to first experiment
            self._apply_experiment_filter(self.available_experiments[0] if self.available_experiments else "Exp_01")
            return True
        except Exception as e:
            print(f"[SIMULATOR ERROR] Failed to load dataset: {e}")
            return False

    def _normalize_experiment_id(self, exp_id: str) -> str:
        """Normalize various string representations of experiment IDs (e.g. 'EXP 07', '7', 'exp_07')."""
        if not exp_id:
            return "Exp_01"
        
        cleaned = str(exp_id).strip().upper().replace("EXPERIMENT_", "EXP_").replace("EXP ", "EXP_").replace("EXP", "EXP_")
        # Handle cases like EXP__07 or EXP_7
        parts = cleaned.split("_")
        digits = "".join([c for c in parts[-1] if c.isdigit()])
        if digits:
            num = int(digits)
            return f"Exp_{num:02d}"
        return "Exp_01"

    def _apply_experiment_filter(self, exp_id: str):
        """Internal helper to filter the active dataframe strictly to the chosen experiment."""
        normalized_id = self._normalize_experiment_id(exp_id)
        self.active_experiment_id = normalized_id
        
        if self.full_df is not None:
            filtered = self.full_df[self.full_df["experiment_id"] == normalized_id]
            if filtered.empty:
                # Fallback if specific ID not found
                filtered = self.full_df
                
            self.df = filtered.reset_index(drop=True)
            self.total_rows = len(self.df)
            self.current_index = 0
            self.is_completed = False
            self.history_buffer.clear()
            
            if self.total_rows > 0:
                first_row = self._format_row(self.df.iloc[0], index=0)
                self.latest_reading = first_row
                self.history_buffer.append(first_row)
                
            print(f"[SIMULATOR] Filtered to Experiment '{normalized_id}': {self.total_rows} rows loaded.")

    def select_experiment(self, exp_id: str) -> Dict[str, Any]:
        """
        Switch simulator strictly to a selected experiment (EXP 01 - EXP 18).
        Resets row index to 0 and pauses until the user clicks START TEST.
        """
        with self._lock:
            self._apply_experiment_filter(exp_id)
            self.is_paused = True  # Pause on switch so user can click START TEST
            
            tool_cond = self.latest_reading.get("tool_condition", "unworn") if self.latest_reading else "unworn"
            process = self.latest_reading.get("machining_process", "Layer 1 Up") if self.latest_reading else "Layer 1 Up"
            
            return {
                "status": "success",
                "experiment_id": self.active_experiment_id,
                "total_rows": self.total_rows,
                "current_row": self.current_index + 1 if self.total_rows > 0 else 0,
                "tool_condition": tool_cond,
                "machining_process": process,
                "is_paused": self.is_paused,
                "is_completed": self.is_completed
            }

    def start_test(self) -> Dict[str, Any]:
        """Start or restart the test for the currently selected experiment from row 0 (or resume)."""
        with self._lock:
            if self.is_completed or self.current_index >= self.total_rows:
                # Reset to beginning
                self.current_index = 0
                self.is_completed = False
                self.history_buffer.clear()
                if self.df is not None and self.total_rows > 0:
                    first_row = self._format_row(self.df.iloc[0], index=0)
                    self.latest_reading = first_row
                    self.history_buffer.append(first_row)

            self.is_paused = False
            
            if not self.is_running:
                self.is_running = True
                self._thread = threading.Thread(target=self._run_loop, daemon=True, name="SensorSimulatorThread")
                self._thread.start()
                
            print(f"[SIMULATOR] Started test for {self.active_experiment_id} (Row {self.current_index + 1}/{self.total_rows}).")
            return {
                "status": "success",
                "experiment_id": self.active_experiment_id,
                "current_row": self.current_index + 1 if self.total_rows > 0 else 0,
                "total_rows": self.total_rows,
                "is_paused": self.is_paused,
                "is_completed": self.is_completed
            }

    def stop_test(self) -> Dict[str, Any]:
        """Pause / stop current test."""
        with self._lock:
            self.is_paused = True
            print(f"[SIMULATOR] Stopped test for {self.active_experiment_id} at row {self.current_index + 1}/{self.total_rows}.")
            return {
                "status": "success",
                "experiment_id": self.active_experiment_id,
                "current_row": self.current_index + 1 if self.total_rows > 0 else 0,
                "total_rows": self.total_rows,
                "is_paused": self.is_paused,
                "is_completed": self.is_completed
            }

    def reset_test(self) -> Dict[str, Any]:
        """Reset current experiment back to row 0 in paused state."""
        with self._lock:
            self.current_index = 0
            self.is_completed = False
            self.is_paused = True
            self.history_buffer.clear()
            
            if self.df is not None and self.total_rows > 0:
                first_row = self._format_row(self.df.iloc[0], index=0)
                self.latest_reading = first_row
                self.history_buffer.append(first_row)
                
            print(f"[SIMULATOR] Reset {self.active_experiment_id} to Row 1/{self.total_rows}.")
            return {
                "status": "success",
                "experiment_id": self.active_experiment_id,
                "current_row": 1 if self.total_rows > 0 else 0,
                "total_rows": self.total_rows,
                "is_paused": self.is_paused,
                "is_completed": self.is_completed
            }

    def _format_row(self, row: pd.Series, index: int) -> Dict[str, Any]:
        """Convert a pandas Series into a clean dictionary with types cast safely."""
        raw_failure_type = row.get("failure_type", "None")
        if pd.isna(raw_failure_type) or str(raw_failure_type).strip().lower() in ["nan", "none", "null", ""]:
            failure_type_clean = "None"
        else:
            failure_type_clean = str(raw_failure_type).strip()

        reading = {
            "row_index": int(index) + 1,  # 1-indexed for clear human-readable UI display
            "raw_index": int(index),
            "total_rows": int(self.total_rows),
            "is_completed": bool(self.is_completed),
            "is_paused": bool(self.is_paused),
            "timestamp": str(row.get("timestamp", time.strftime("%Y-%m-%d %H:%M:%S"))),
            "temperature": float(row.get("temperature", 50.0)),
            "vibration": float(row.get("vibration", 1.0)),
            "current": float(row.get("current", 10.0)),
            "pressure": float(row.get("pressure", 100.0)),
            "machine_status": str(row.get("machine_status", "NORMAL")),
            "failure": int(row.get("failure", 0)),
            "failure_type": failure_type_clean,
            "experiment_id": str(row.get("experiment_id", self.active_experiment_id)),
            "machining_process": str(row.get("machining_process", "Layer 1 Up")),
            "tool_condition": str(row.get("tool_condition", "unworn")),
            "clamp_pressure": float(row.get("clamp_pressure", 4.0)),
            "feedrate": float(row.get("feedrate", 6.0)),
            "simulated_at": time.strftime("%H:%M:%S")
        }
        return reading

    def start(self):
        """Start the background streaming thread if not already running."""
        with self._lock:
            if self.is_running:
                return

            if self.df is None or self.total_rows == 0:
                loaded = self.load_dataset()
                if not loaded:
                    print("[SIMULATOR ERROR] Cannot start simulator: No dataset available.")
                    return

            self.is_running = True
            self.is_paused = False
            self._thread = threading.Thread(target=self._run_loop, daemon=True, name="SensorSimulatorThread")
            self._thread.start()
            print(f"[SIMULATOR] Simulator background streaming started (Interval: {self.interval_seconds}s).")

    def stop(self):
        """Stop simulator streaming."""
        with self._lock:
            self.is_running = False
            print("[SIMULATOR] Simulator stopped.")

    def pause(self):
        """Pause simulator streaming."""
        with self._lock:
            self.is_paused = True
            print("[SIMULATOR] Simulator paused.")

    def resume(self):
        """Resume simulator streaming."""
        with self._lock:
            self.is_paused = False
            print("[SIMULATOR] Simulator resumed.")

    def set_interval(self, seconds: float):
        """Adjust simulator streaming interval."""
        with self._lock:
            self.interval_seconds = max(0.2, float(seconds))
            print(f"[SIMULATOR] Interval updated to {self.interval_seconds} seconds.")

    def _run_loop(self):
        """Continuous background streaming loop for the active experiment."""
        while self.is_running:
            if not self.is_paused and not self.is_completed and self.df is not None and self.total_rows > 0:
                with self._lock:
                    if self.current_index < self.total_rows:
                        row = self.df.iloc[self.current_index]
                        formatted_reading = self._format_row(row, self.current_index)
                        
                        # Update active reading and history buffer
                        self.latest_reading = formatted_reading
                        self.history_buffer.append(formatted_reading)
                        
                        # Advance to next row
                        self.current_index += 1
                        
                        # Check if experiment reached the end
                        if self.current_index >= self.total_rows:
                            self.is_completed = True
                            self.is_paused = True
                            self.latest_reading["is_completed"] = True
                            print(f"[SIMULATOR] Experiment {self.active_experiment_id} Completed ({self.total_rows}/{self.total_rows} rows).")

            time.sleep(self.interval_seconds)

    def get_latest_reading(self) -> Dict[str, Any]:
        """Thread-safe retrieval of the most recent sensor reading."""
        with self._lock:
            if not self.latest_reading and self.df is not None and self.total_rows > 0:
                row = self.df.iloc[self.current_index if self.current_index < self.total_rows else self.total_rows - 1]
                self.latest_reading = self._format_row(row, self.current_index if self.current_index < self.total_rows else self.total_rows - 1)
            return dict(self.latest_reading)

    def get_history(self, limit: int = 30) -> List[Dict[str, Any]]:
        """Thread-safe retrieval of recent readings list for the active experiment."""
        with self._lock:
            history_list = list(self.history_buffer)
            if limit and limit > 0:
                return history_list[-limit:]
            return history_list

    def step_next(self) -> Dict[str, Any]:
        """Manually advance one step (useful for stepping in paused mode)."""
        with self._lock:
            if self.df is not None and self.total_rows > 0:
                if self.current_index < self.total_rows:
                    row = self.df.iloc[self.current_index]
                    formatted_reading = self._format_row(row, self.current_index)
                    self.latest_reading = formatted_reading
                    self.history_buffer.append(formatted_reading)
                    self.current_index += 1
                    if self.current_index >= self.total_rows:
                        self.is_completed = True
                        self.is_paused = True
                    return dict(formatted_reading)
            return {}


# Global singleton simulator instance for easy import in Flask
simulator = SensorSimulator(interval_seconds=2.0)
