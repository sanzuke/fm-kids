<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

/**
 * The redirect flow finishes at the callback page, which sends the one-time code and PKCE
 * verifier to the server. The server exchanges them with Google, then signs the player in.
 */
class GoogleCallbackTest extends TestCase
{
    use RefreshDatabase;

    private const REDIRECT = 'http://localhost:38029/auth/callback/google/';

    protected function setUp(): void
    {
        parent::setUp();
        config([
            'services.google.client_id' => 'test-client-id',
            'services.google.client_secret' => 'test-client-secret',
        ]);
    }

    /** @param array<string, mixed> $overrides */
    private function fakeGoogle(array $overrides = []): void
    {
        Http::fake([
            'https://oauth2.googleapis.com/token' => Http::response(['id_token' => 'fake-id-token']),
            'https://oauth2.googleapis.com/tokeninfo' => Http::response(array_merge([
                'iss' => 'https://accounts.google.com',
                'aud' => 'test-client-id',
                'exp' => now()->addHour()->timestamp,
                'email_verified' => 'true',
                'sub' => 'google-123',
                'email' => 'player@example.com',
                'name' => 'Player One',
            ], $overrides)),
        ]);
    }

    /** @return array<string, string> */
    private function callbackPayload(): array
    {
        return [
            'code' => 'fake-code',
            'redirect_uri' => self::REDIRECT,
            'code_verifier' => str_repeat('a', 64),
        ];
    }

    public function test_callback_exchanges_the_code_and_creates_a_passwordless_account(): void
    {
        $this->fakeGoogle();

        $response = $this->postJson('/api/auth/google/callback', $this->callbackPayload());

        $response->assertOk()
            ->assertJsonPath('data.user.email', 'player@example.com')
            ->assertJsonPath('data.user.name', 'Player One');
        $this->assertNotEmpty($response->json('data.token'));

        $user = User::where('email', 'player@example.com')->firstOrFail();
        $this->assertSame('google-123', $user->google_id);
        $this->assertNull($user->password);
        $this->assertNotNull($user->email_verified_at);

        Http::assertSent(fn ($request) => $request->url() === 'https://oauth2.googleapis.com/token'
            && $request['client_secret'] === 'test-client-secret'
            && $request['code'] === 'fake-code'
            && $request['code_verifier'] === str_repeat('a', 64)
            && $request['redirect_uri'] === self::REDIRECT);
    }

    public function test_callback_links_an_existing_email_account_and_keeps_its_saves(): void
    {
        $existing = User::factory()->create([
            'email' => 'Player@Example.com',
            'password' => 'secret123',
        ]);
        $originalPassword = $existing->password;
        $this->fakeGoogle(['email' => 'player@example.com']);

        $this->postJson('/api/auth/google/callback', $this->callbackPayload())
            ->assertOk()
            ->assertJsonPath('data.user.id', $existing->id);

        $existing->refresh();
        $this->assertSame('google-123', $existing->google_id);
        $this->assertSame($originalPassword, $existing->password);
    }

    public function test_callback_reports_a_rejected_code(): void
    {
        Http::fake([
            'https://oauth2.googleapis.com/token' => Http::response(['error' => 'invalid_grant'], 400),
        ]);

        $this->postJson('/api/auth/google/callback', $this->callbackPayload())
            ->assertStatus(422)
            ->assertJsonPath('errors.code.0', 'Google sign-in failed. Try again.');
    }

    public function test_callback_reports_a_missing_client_secret(): void
    {
        config(['services.google.client_secret' => '']);

        $this->postJson('/api/auth/google/callback', $this->callbackPayload())
            ->assertStatus(422)
            ->assertJsonPath('errors.code.0', 'Google sign-in is not configured on this server.');
    }

    public function test_callback_requires_the_pkce_verifier(): void
    {
        $this->postJson('/api/auth/google/callback', [
            'code' => 'fake-code',
            'redirect_uri' => self::REDIRECT,
        ])->assertStatus(422)->assertJsonValidationErrors('code_verifier');
    }
}
