<script lang="ts">
	import { Avatar as AvatarPrimitive } from "bits-ui";
	import { cn } from "$lib/utils";

	type $$Props = AvatarPrimitive.ImageProps;
	type $$Events = AvatarPrimitive.ImageEvents;

	let className: $$Props["class"] = undefined;
	export { className as class };
	export let src: $$Props["src"] = undefined;
	export let alt: $$Props["alt"] = undefined;
</script>

<AvatarPrimitive.Image
	{src}
	{alt}
	class={cn("aspect-square h-full w-full", className)}
	{...$$restProps}
	on:loadingstatuschange
>
	<slot />
</AvatarPrimitive.Image>