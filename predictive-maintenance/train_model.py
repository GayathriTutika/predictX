"""
=============================================================================
Predictive Maintenance - ML Model Training Pipeline
=============================================================================
This script trains a Random Forest Classifier to predict equipment failure
based on live sensor telemetry features (temperature, vibration, current, pressure).

Model artifacts and feature configurations are saved to models/ for inference.
"""

import os
import sys
import joblib
import pandas as pd
import numpy as np
from sklearn.model_selection import train_test_split
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import (
    accuracy_score,
    precision_score,
    recall_score,
    f1_score,
    confusion_matrix,
    classification_report
)

# =============================================================================
# CONFIGURATION SECTION - Easily change paths and column names here
# =============================================================================
DATA_PATH = os.path.join(os.path.dirname(__file__), "data", "sensor_data.csv")
MODEL_DIR = os.path.join(os.path.dirname(__file__), "models")
MODEL_FILE = os.path.join(MODEL_DIR, "predictive_maintenance_model.pkl")

# Sensor feature column names used for training and prediction
FEATURE_COLUMNS = ["temperature", "vibration", "current", "pressure"]

# Target column name: 0 = Normal/Warning (Healthy/Operating), 1 = Failure/Critical
TARGET_COLUMN = "failure"

# Model hyperparameters
RANDOM_STATE = 42
TEST_SIZE = 0.2
N_ESTIMATORS = 100
MAX_DEPTH = 10


def load_dataset(file_path: str) -> pd.DataFrame:
    """Load the sensor dataset from CSV with robust error handling."""
    if not os.path.exists(file_path):
        print(f"\n[ERROR] Dataset file not found at: {file_path}")
        print("Please ensure 'data/sensor_data.csv' exists before training.")
        sys.exit(1)

    print(f"\n[INFO] Loading dataset from: {file_path}")
    df = pd.read_csv(file_path)
    print(f"[INFO] Successfully loaded {len(df)} rows and {len(df.columns)} columns.")
    return df


def preprocess_data(df: pd.DataFrame, feature_cols: list, target_col: str):
    """
    Validate columns, handle missing values, and extract features and target.
    """
    print("\n--- Step 1: Data Inspection & Preprocessing ---")
    
    # Check for required feature columns
    missing_features = [col for col in feature_cols if col not in df.columns]
    if missing_features:
        raise ValueError(
            f"Missing required feature column(s) in CSV: {missing_features}. "
            f"Available columns: {list(df.columns)}"
        )

    # Check for target column
    if target_col not in df.columns:
        raise ValueError(
            f"Target column '{target_col}' not found in CSV. "
            f"Available columns: {list(df.columns)}"
        )

    # Inspect missing values
    null_counts = df[feature_cols + [target_col]].isnull().sum()
    print("[INFO] Null values per column:")
    for col, count in null_counts.items():
        print(f"   - {col}: {count}")

    # Handle missing values: Forward-fill followed by median imputation
    df_clean = df.copy()
    for col in feature_cols:
        if df_clean[col].isnull().any():
            median_val = df_clean[col].median()
            df_clean[col] = df_clean[col].fillna(median_val)
            print(f"[INFO] Imputed missing values in '{col}' with median: {median_val:.2f}")

    if df_clean[target_col].isnull().any():
        df_clean = df_clean.dropna(subset=[target_col])
        print(f"[INFO] Dropped rows with missing target values.")

    X = df_clean[feature_cols]
    y = df_clean[target_col].astype(int)

    print(f"[INFO] Feature shape: {X.shape}, Target distribution:")
    print(y.value_counts().to_string())

    return X, y


def train_and_evaluate_model(X: pd.DataFrame, y: pd.Series):
    """
    Split data, train Random Forest, and print evaluation metrics.
    """
    print("\n--- Step 2: Model Training & Evaluation ---")
    
    # Split into train and test sets
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=TEST_SIZE, random_state=RANDOM_STATE, stratify=y
    )
    print(f"[INFO] Training set size: {len(X_train)} rows | Test set size: {len(X_test)} rows")

    # Initialize and fit Random Forest Classifier
    model = RandomForestClassifier(
        n_estimators=N_ESTIMATORS,
        max_depth=MAX_DEPTH,
        random_state=RANDOM_STATE,
        class_weight="balanced"
    )
    model.fit(X_train, y_train)
    print("[INFO] Random Forest Classifier training completed.")

    # Predictions
    y_pred = model.predict(X_test)
    y_prob = model.predict_proba(X_test)[:, 1] if len(model.classes_) > 1 else np.zeros(len(y_test))

    # Metric calculations
    accuracy = accuracy_score(y_test, y_pred)
    precision = precision_score(y_test, y_pred, zero_division=0)
    recall = recall_score(y_test, y_pred, zero_division=0)
    f1 = f1_score(y_test, y_pred, zero_division=0)
    cm = confusion_matrix(y_test, y_pred)

    print("\n" + "=" * 55)
    print("           MODEL PERFORMANCE METRICS")
    print("=" * 55)
    print(f" Accuracy : {accuracy:.4f} ({accuracy * 100:.2f}%)")
    print(f" Precision: {precision:.4f}")
    print(f" Recall   : {recall:.4f}")
    print(f" F1-Score : {f1:.4f}")
    print("-" * 55)
    print("Confusion Matrix:")
    print(f"  [TN={cm[0,0]:<4}  FP={cm[0,1]:<4}]  (Actual Normal / Predicted Normal, Failure)")
    if cm.shape[0] > 1:
        print(f"  [FN={cm[1,0]:<4}  TP={cm[1,1]:<4}]  (Actual Failure / Predicted Normal, Failure)")
    print("-" * 55)
    print("Classification Report:")
    print(classification_report(y_test, y_pred, target_names=["Normal/Healthy", "Failure/Critical"], zero_division=0))
    print("=" * 55)

    # Feature Importance
    print("\nFeature Importances:")
    importances = model.feature_importances_
    for col, imp in sorted(zip(FEATURE_COLUMNS, importances), key=lambda x: x[1], reverse=True):
        print(f"  - {col:<15}: {imp:.4f} ({imp*100:.1f}%)")

    metrics_dict = {
        "accuracy": float(accuracy),
        "precision": float(precision),
        "recall": float(recall),
        "f1_score": float(f1),
        "confusion_matrix": cm.tolist()
    }

    return model, metrics_dict


def save_model_artifact(model, feature_names: list, metrics: dict, output_path: str):
    """
    Serialize the trained model, feature order, and metrics into a .pkl file.
    """
    print("\n--- Step 3: Saving Trained Model ---")
    os.makedirs(os.path.dirname(output_path), exist_ok=True)
    
    artifact = {
        "model": model,
        "feature_names": feature_names,
        "metrics": metrics,
        "model_type": "RandomForestClassifier",
        "description": "Predictive Maintenance Equipment Failure Predictor"
    }
    
    joblib.dump(artifact, output_path)
    print(f"[SUCCESS] Model artifact successfully saved to: {output_path}")
    print(f"[INFO] Saved feature names order: {feature_names}")


def main():
    print("=" * 60)
    print("  PREDICTIVE MAINTENANCE - ML MODEL TRAINING PIPELINE")
    print("=" * 60)
    
    # 1. Load Data
    df = load_dataset(DATA_PATH)

    # 2. Preprocess Data
    X, y = preprocess_data(df, FEATURE_COLUMNS, TARGET_COLUMN)

    # 3. Train & Evaluate
    model, metrics = train_and_evaluate_model(X, y)

    # 4. Save Artifact
    save_model_artifact(model, FEATURE_COLUMNS, metrics, MODEL_FILE)
    print("\n[READY] Model is ready for real-time simulation and Flask inference.")


if __name__ == "__main__":
    main()
