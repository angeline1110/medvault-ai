import {
  apiRequest,
  apiBlobRequest,
  API_BASE_URL,
} from "./api";

import type {
  EmergencyProfile,
  EmergencyProfileRequest,
  EmergencySharingResponse,
  EmergencyRegenerateResponse,
  EmergencyDeleteResponse,
  PublicEmergencyProfile,
} from "../types/emergency";


// Get private emergency profile

export function getEmergencyProfile() {
  return apiRequest<EmergencyProfile>(
    "/emergency/profile"
  );
}


// Create or update profile

export function saveEmergencyProfile(
  data: EmergencyProfileRequest
) {
  return apiRequest<EmergencyProfile>(
    "/emergency/profile",
    {
      method: "PUT",
      body: JSON.stringify(data),
    }
  );
}


// Enable or disable public sharing

export function updateEmergencySharing(
  isEnabled: boolean
) {
  return apiRequest<EmergencySharingResponse>(
    "/emergency/sharing",
    {
      method: "PATCH",
      body: JSON.stringify({
        is_enabled: isEnabled,
      }),
    }
  );
}


// Get QR code as an image

export function getEmergencyQR() {
  return apiBlobRequest("/emergency/qr");
}


// Regenerate QR link

export function regenerateEmergencyQR() {
  return apiRequest<EmergencyRegenerateResponse>(
    "/emergency/regenerate",
    {
      method: "POST",
    }
  );
}


// Delete profile

export function deleteEmergencyProfile() {
  return apiRequest<EmergencyDeleteResponse>(
    "/emergency/profile",
    {
      method: "DELETE",
    }
  );
}


// Public emergency information
// No JWT or login required

export async function getPublicEmergencyProfile(
  token: string,
  signal?: AbortSignal
): Promise<PublicEmergencyProfile> {
  const response = await fetch(
    `${API_BASE_URL.replace(/\/$/, "")}/emergency/public/${encodeURIComponent(token)}`,
    {
      method: "GET",
      cache: "no-store",
      credentials: "omit",
      referrerPolicy: "no-referrer",
      signal,
    }
  );

  if (response.status === 404) {
    throw new Error(
      "This emergency profile is unavailable or its link has been revoked."
    );
  }

  if (!response.ok) {
    throw new Error(
      "Unable to load emergency information."
    );
  }

  return response.json();
}