terraform {
  required_providers {
    google-beta = {
      source  = "hashicorp/google-beta"
      version = ">= 5.0.0"
    }
  }
}

variable "project_id" {
  type    = string
  default = "gen-lang-client-0211238138"
}

variable "hosting_site_id" {
  type        = string
  description = "Must be globally unique across Firebase Hosting."
  default     = "fintrackai-g9-fee"
}

variable "firestore_database_id" {
  type    = string
  default = "ai-studio-fintrackai-b2c4b07b-7ee2-41a5-9260-5229448c7740"
}

resource "google_firebase_web_app" "fintrack" {
  provider     = google-beta
  project      = var.project_id
  display_name = "FINTRACK Web App"
}

resource "google_firebase_hosting_site" "default" {
  provider = google-beta
  project  = var.project_id
  site_id  = var.hosting_site_id
  app_id   = google_firebase_web_app.fintrack.app_id
}

# Authorizes localhost, Firebase Hosting domains, and the live Vercel domain for Google Sign-In
resource "google_identity_platform_config" "auth_config" {
  provider = google-beta
  project  = var.project_id

  authorized_domains = [
    "localhost",
    "${var.project_id}.firebaseapp.com",
    "${var.project_id}.web.app",
    "${var.hosting_site_id}.web.app",
    "fintrackai-g9-fee-project.vercel.app"
  ]
}

data "google_firebase_web_app_config" "fintrack_config" {
  provider   = google-beta
  project    = var.project_id
  web_app_id = google_firebase_web_app.fintrack.app_id
}

output "firebase_config" {
  value = {
    apiKey              = data.google_firebase_web_app_config.fintrack_config.api_key
    authDomain          = data.google_firebase_web_app_config.fintrack_config.auth_domain
    projectId           = var.project_id
    firestoreDatabaseId = var.firestore_database_id
    storageBucket       = data.google_firebase_web_app_config.fintrack_config.storage_bucket
    messagingSenderId   = data.google_firebase_web_app_config.fintrack_config.messaging_sender_id
    appId               = google_firebase_web_app.fintrack.app_id
  }
}
