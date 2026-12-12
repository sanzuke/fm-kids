<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

/**
 * Google sign-in verifies the ID token, then either creates a passwordless account or links
 * the verified Google email to the existing account so its saves stay in place.
 */
class GoogleAuthTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config(['services.google.client_id' => 'test-client-id']);
    }

    /** @param array<string, mixed> $overrides */
    private function fakeClaims(array $overrides = []): void
    {
        Http::fake(['*' => Http::response(array_merge([
            'iss' => 'https://accounts.google.com',
            'aud' => 'test-client-id',
            'exp' => now()->addHour()->timestamp,
            'email_verified' => 'true',
            'sub' => 'google-123',
            'email' => 'player@example.com',
            'name' => 'Player One',
        ], $overrides))]);
    }

    public function test_a_google_token_creates_a_passwordless_account(): void
    {
        $this->fakeClaims();

        $response = $this->postJson('/api/auth/google', ['credential' => 'fake-credential']);

        $response->assertOk()
            ->assertJsonPath('data.user.email', 'player@example.com')
            ->assertJsonPath('data.user.name', 'Player One');
        $this->assertNotEmpty($response->json('data.token'));

        $user = User::where('email', 'player@example.com')->firstOrFail();
        $this->assertSame('google-123', $user->google_id);
        $this->assertNull($user->password);
        $this->assertNotNull($user->email_verified_at);
    }

    public function test_google_links_an_existing_email_account_and_keeps_its_saves(): void
    {
        $existing = User::factory()->create([
            'email' => 'Player@Example.com',
            'password' => 'secret123',
        ]);
        $originalPassword = $existing->password;
        $this->fakeClaims(['email' => 'player@example.com']);

        $this->postJson('/api/auth/google', ['credential' => 'fake-credential'])
            ->assertOk()
            ->assertJsonPath('data.user.id', $existing->id);

        $existing->refresh();
        $this->assertSame('google-123', $existing->google_id);
        $this->assertSame($originalPassword, $existing->password);
    }

    public function test_google_rejects_a_token_for_another_client(): void
    {
        $this->fakeClaims(['aud' => 'another-client']);

        $this->postJson('/api/auth/google', ['credential' => 'fake-credential'])
            ->assertStatus(422)
            ->assertJsonPath('errors.credential.0', 'Google sign-in failed. Try again.');
    }

    public function test_google_rejects_an_unverified_email(): void
    {
        $this->fakeClaims(['email_verified' => 'false']);

        $this->postJson('/api/auth/google', ['credential' => 'fake-credential'])
            ->assertStatus(422)
            ->assertJsonPath('errors.credential.0', 'Google sign-in failed. Try again.');
    }

    public function test_google_refuses_to_link_an_email_owned_by_another_google_account(): void
    {
        User::factory()->create([
            'email' => 'player@example.com',
            'google_id' => 'google-old',
        ]);
        $this->fakeClaims(['sub' => 'google-new']);

        $this->postJson('/api/auth/google', ['credential' => 'fake-credential'])
            ->assertStatus(422)
            ->assertJsonPath('errors.credential.0', 'This email is linked to another Google account.');
    }

    public function test_google_explains_when_the_server_has_no_client_id(): void
    {
        config(['services.google.client_id' => '']);

        $this->postJson('/api/auth/google', ['credential' => 'fake-credential'])
            ->assertStatus(422)
            ->assertJsonPath('errors.credential.0', 'Google sign-in is not configured on this server.');
    }
}
