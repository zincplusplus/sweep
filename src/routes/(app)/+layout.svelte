<script lang="ts">
	import { onMount, onDestroy } from 'svelte';
	import { browser } from '$app/environment';
	import { ensureTokenSilent, fetchAndCacheEmail, userEmail, userPicture, signOut } from '$lib/auth';
	import { goto } from '$app/navigation';
	import { page } from '$app/stores';
	import { base } from '$app/paths';
	import { Button } from '$lib/components/ui/button';
	import { LogOut, ChevronDown } from 'lucide-svelte';

	let ready = false;
	let dropdownOpen = false;

	onMount(async () => {
		// Try to restore from sessionStorage or silently mint a new token
		const ok = await ensureTokenSilent('openid email https://www.googleapis.com/auth/gmail.modify');
		if (!ok) {
			const next = encodeURIComponent($page.url.pathname + $page.url.search);
			goto(`/login?next=${next}`);
			return;
		}
		await fetchAndCacheEmail(); // optional, for header display
		ready = true;
	});

	function logout() {
		signOut();
		goto('/login');
	}

	// Helper function to get user initials from email
	function getUserInitials(email: string): string {
		if (!email) return 'U';
		const namePart = email.split('@')[0];
		const parts = namePart.split(/[._-]/);
		if (parts.length >= 2) {
			return (parts[0][0] + parts[1][0]).toUpperCase();
		}
		return namePart[0].toUpperCase();
	}

	// Close dropdown when clicking outside
	function handleClickOutside(event: MouseEvent) {
		if (dropdownOpen && !(event.target as Element).closest('.relative')) {
			dropdownOpen = false;
		}
	}

	onMount(async () => {
		// Add click outside listener (only in browser)
		if (browser) {
			document.addEventListener('click', handleClickOutside);
		}

		// Try to restore from sessionStorage or silently mint a new token
		const ok = await ensureTokenSilent('openid email https://www.googleapis.com/auth/gmail.modify');
		if (!ok) {
			const next = encodeURIComponent($page.url.pathname + $page.url.search);
			goto(`/login?next=${next}`);
			return;
		}
		await fetchAndCacheEmail(); // optional, for header display
		ready = true;
	});

	// Cleanup listener on component destroy
	onDestroy(() => {
		if (browser) {
			document.removeEventListener('click', handleClickOutside);
		}
	});
</script>

<svelte:head>
	<link rel="stylesheet" href={`./src/app.css`} />
	<script src="https://apis.google.com/js/api.js"></script>
	<script src="https://accounts.google.com/gsi/client"></script>
</svelte:head>

{#if ready}
	<header class="border-b p-4 flex items-center justify-between">
		<a href="/dashboard" class="font-semibold">Sweep</a>
		<div class="flex items-center">
			{#if $userEmail}
				<div class="relative">
					<!-- Avatar trigger button -->
					<button
						class="flex items-center gap-2 p-2 rounded-lg hover:bg-gray-50 transition-colors"
						onclick={() => dropdownOpen = !dropdownOpen}
					>
						<div class="h-8 w-8 rounded-full overflow-hidden border border-gray-200">
							{#if $userPicture}
								<img
									src={$userPicture}
									alt={$userEmail}
									class="h-full w-full object-cover"
									referrerpolicy="no-referrer"
								/>
							{:else}
								<div class="h-full w-full bg-primary/10 text-primary flex items-center justify-center font-medium text-sm">
									{getUserInitials($userEmail)}
								</div>
							{/if}
						</div>
						<ChevronDown class="h-4 w-4 text-gray-500 transition-transform {dropdownOpen ? 'rotate-180' : ''}" />
					</button>

					<!-- Dropdown menu -->
					{#if dropdownOpen}
						<div class="absolute right-0 mt-2 w-56 bg-white border border-gray-200 rounded-lg shadow-lg z-50">
							<!-- User info section -->
							<div class="p-3 border-b border-gray-100">
								<p class="text-sm font-medium text-gray-900">Account</p>
								<p class="text-xs text-gray-500 truncate">{$userEmail}</p>
							</div>

							<!-- Sign out option -->
							<div class="p-1">
								<button
									class="flex items-center w-full px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 rounded-md transition-colors"
									onclick={() => {
										dropdownOpen = false;
										logout();
									}}
								>
									<LogOut class="mr-3 h-4 w-4" />
									Sign out
								</button>
							</div>
						</div>
					{/if}
				</div>
			{/if}
		</div>
	</header>
	<main><slot /></main>
{:else}
	<!-- tiny skeleton -->
	<main class="p-6 text-sm text-gray-500">Checking session…</main>
{/if}
