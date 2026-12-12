<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\Auth\GoogleIdToken;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;
use Throwable;

class AuthController extends Controller
{
    public function register(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:80'],
            'email' => ['required', 'email', 'max:255', 'unique:users,email'],
            'password' => ['required', Password::min(8)],
        ]);
        $user = User::create($data);

        return $this->token($user, 201);
    }

    public function login(Request $request): JsonResponse
    {
        $data = $request->validate(['email' => ['required', 'email'], 'password' => ['required', 'string']]);
        $user = User::where('email', $data['email'])->first();
        if (! $user || ! Hash::check($data['password'], $user->password)) {
            throw ValidationException::withMessages(['email' => 'These credentials do not match our records.']);
        }

        return $this->token($user);
    }

    /**
     * Sign in with a Google Identity Services ID token. A verified Google email links to the
     * existing account with that email; otherwise a passwordless account is created.
     */
    public function google(Request $request, GoogleIdToken $google): JsonResponse
    {
        $data = $request->validate([
            'credential' => ['required', 'string', 'max:4096'],
        ]);
        $claims = $google->verify($data['credential']);

        return $this->token($this->userFromGoogle($claims));
    }

    /**
     * Complete the browser redirect flow. The callback page sends the one-time code and the
     * PKCE verifier here; only the server knows the client secret Google requires at this step.
     */
    public function googleCallback(Request $request, GoogleIdToken $google): JsonResponse
    {
        $data = $request->validate([
            'code' => ['required', 'string', 'max:4096'],
            'redirect_uri' => ['required', 'url', 'max:2048'],
            'code_verifier' => ['required', 'string', 'min:43', 'max:128'],
        ]);

        $clientId = trim((string) config('services.google.client_id'));
        $clientSecret = trim((string) config('services.google.client_secret'));
        if ($clientId === '' || $clientSecret === '') {
            throw ValidationException::withMessages([
                'code' => 'Google sign-in is not configured on this server.',
            ]);
        }

        try {
            $response = Http::asForm()
                ->acceptJson()
                ->timeout(10)
                ->post('https://oauth2.googleapis.com/token', [
                    'code' => $data['code'],
                    'client_id' => $clientId,
                    'client_secret' => $clientSecret,
                    'redirect_uri' => $data['redirect_uri'],
                    'grant_type' => 'authorization_code',
                    'code_verifier' => $data['code_verifier'],
                ]);
        } catch (Throwable $e) {
            // the code and secret are in the request body, so only the failure kind is logged
            logger()->warning('Google code exchange failed.', ['error' => $e::class]);
            throw ValidationException::withMessages([
                'code' => 'Google sign-in is unavailable right now. Try again.',
            ]);
        }

        if (! $response->ok()) {
            logger()->warning('Google code exchange rejected.', ['status' => $response->status()]);
            throw ValidationException::withMessages([
                'code' => 'Google sign-in failed. Try again.',
            ]);
        }

        $idToken = (string) ($response->json('id_token') ?? '');
        if ($idToken === '') {
            throw ValidationException::withMessages([
                'code' => 'Google sign-in failed. Try again.',
            ]);
        }

        $claims = $google->verify($idToken);

        return $this->token($this->userFromGoogle($claims));
    }

    /** @param array{sub: string, email: string, name: string} $claims */
    private function userFromGoogle(array $claims): User
    {
        $user = User::where('google_id', $claims['sub'])->first();

        if (! $user) {
            // match the address without regard to case so an older password account keeps its saves
            $user = User::whereRaw('lower(email) = ?', [$claims['email']])->orderBy('id')->first();

            if ($user) {
                if ($user->google_id !== null && $user->google_id !== $claims['sub']) {
                    throw ValidationException::withMessages([
                        'credential' => 'This email is linked to another Google account.',
                    ]);
                }
                $user->google_id = $claims['sub'];
            } else {
                $user = new User([
                    'name' => mb_substr($claims['name'] !== '' ? $claims['name'] : explode('@', $claims['email'])[0], 0, 80),
                    'email' => $claims['email'],
                    'google_id' => $claims['sub'],
                ]);
            }

            // Google has verified this address, so the account can carry that proof
            if ($user->email_verified_at === null) {
                $user->email_verified_at = now();
            }
            $user->save();
        }

        return $user;
    }

    private function token(User $user, int $status = 200): JsonResponse
    {
        return response()->json(['data' => [
            'user' => ['id' => $user->id, 'name' => $user->name, 'email' => $user->email],
            'token' => $user->createToken('game')->plainTextToken,
        ]], $status);
    }
}
