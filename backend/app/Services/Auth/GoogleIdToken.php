<?php

namespace App\Services\Auth;

use Illuminate\Support\Facades\Http;
use Illuminate\Validation\ValidationException;
use Throwable;

/**
 * Verifies the ID token Google Identity Services hands to the browser.
 *
 * Google's tokeninfo endpoint checks the signature and expiry; this class then checks that the
 * token was issued for this game and carries a verified email. A high-traffic deployment can
 * verify the JWT locally against Google's JWKS instead, at the cost of a JWT dependency.
 */
class GoogleIdToken
{
    /**
     * @return array{sub: string, email: string, name: string}
     *
     * @throws ValidationException
     */
    public function verify(string $credential): array
    {
        $clientId = trim((string) config('services.google.client_id'));
        if ($clientId === '') {
            throw ValidationException::withMessages([
                'credential' => 'Google sign-in is not configured on this server.',
            ]);
        }

        try {
            $response = Http::asForm()
                ->acceptJson()
                ->timeout(8)
                ->post('https://oauth2.googleapis.com/tokeninfo', ['id_token' => $credential]);
        } catch (Throwable $e) {
            // the credential is in the request body, so only the failure kind is logged
            logger()->warning('Google token verification failed.', ['error' => $e::class]);
            throw ValidationException::withMessages([
                'credential' => 'Google sign-in is unavailable right now. Try again.',
            ]);
        }

        if (! $response->ok()) {
            throw ValidationException::withMessages([
                'credential' => 'Google sign-in failed. Try again.',
            ]);
        }

        $claims = $response->json();
        $issuer = (string) ($claims['iss'] ?? '');
        $audience = (string) ($claims['aud'] ?? '');
        $expires = (int) ($claims['exp'] ?? 0);
        $emailVerified = filter_var($claims['email_verified'] ?? false, FILTER_VALIDATE_BOOLEAN);
        $subject = (string) ($claims['sub'] ?? '');
        $email = strtolower(trim((string) ($claims['email'] ?? '')));

        $valid = in_array($issuer, ['accounts.google.com', 'https://accounts.google.com'], true)
            && hash_equals($clientId, $audience)
            && $expires >= now()->timestamp
            && $emailVerified
            && $subject !== ''
            && filter_var($email, FILTER_VALIDATE_EMAIL);

        if (! $valid) {
            throw ValidationException::withMessages([
                'credential' => 'Google sign-in failed. Try again.',
            ]);
        }

        return [
            'sub' => $subject,
            'email' => $email,
            'name' => trim((string) ($claims['name'] ?? '')),
        ];
    }
}
