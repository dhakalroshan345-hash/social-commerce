const isNeutralCorner = (pixels, pixelIndex) => {
	const offset = pixelIndex * 4;
	if (pixels[offset + 3] === 0) return false;
	const red = pixels[offset];
	const green = pixels[offset + 1];
	const blue = pixels[offset + 2];
	const brightest = Math.max(red, green, blue);
	const darkest = Math.min(red, green, blue);

	return darkest >= 150 && brightest - darkest <= 48;
};

export const removeWhiteImageBackground = (pixels, width, height) => {
	const pixelCount = width * height;
	if (
		!Number.isInteger(width) ||
		!Number.isInteger(height) ||
		width < 1 ||
		height < 1 ||
		!pixels ||
		pixels.length !== pixelCount * 4
	) {
		throw new TypeError("Image pixels must match the supplied dimensions.");
	}

	if (width < 3 || height < 3) return 0;

	const cornerIndices = [
		0,
		width - 1,
		(height - 1) * width,
		height * width - 1,
	];
	const cornerColors = cornerIndices
		.filter((pixelIndex) => isNeutralCorner(pixels, pixelIndex))
		.map((pixelIndex) => {
			const offset = pixelIndex * 4;
			return [pixels[offset], pixels[offset + 1], pixels[offset + 2]];
		});
	if (cornerColors.length < 3) return 0;

	const background = [0, 1, 2].map((channel) => {
		const sorted = cornerColors.map((color) => color[channel]).sort((a, b) => a - b);
		return sorted[Math.floor(sorted.length / 2)];
	});
	const backgroundChroma = Math.max(...background) - Math.min(...background);
	const backgroundDarkest = Math.min(...background);
	const isBackground = (pixelIndex, edge = false) => {
		const offset = pixelIndex * 4;
		if (pixels[offset + 3] === 0) return false;
		const red = pixels[offset];
		const green = pixels[offset + 1];
		const blue = pixels[offset + 2];
		const brightest = Math.max(red, green, blue);
		const darkest = Math.min(red, green, blue);
		const colorDistance = Math.max(
			Math.abs(red - background[0]),
			Math.abs(green - background[1]),
			Math.abs(blue - background[2]),
		);

		return (
			brightest - darkest <= backgroundChroma + 30 &&
			darkest >= backgroundDarkest - 60 &&
			colorDistance <= (edge ? 48 : 64)
		);
	};

	const queued = new Uint8Array(pixelCount);
	const queue = new Uint32Array(pixelCount);
	let head = 0;
	let tail = 0;
	const addSeed = (pixelIndex) => {
		if (!isBackground(pixelIndex, true)) return;
		queued[pixelIndex] = 1;
		queue[tail++] = pixelIndex;
	};

	for (let x = 0; x < width; x += 1) {
		addSeed(x);
		addSeed((height - 1) * width + x);
	}
	for (let y = 1; y < height - 1; y += 1) {
		addSeed(y * width);
		addSeed(y * width + width - 1);
	}

	while (head < tail) {
		const pixelIndex = queue[head++];
		const x = pixelIndex % width;
		if (x > 0) addBackgroundPixel(pixelIndex - 1);
		if (x < width - 1) addBackgroundPixel(pixelIndex + 1);
		if (pixelIndex >= width) addBackgroundPixel(pixelIndex - width);
		if (pixelIndex < pixelCount - width) addBackgroundPixel(pixelIndex + width);
	}

	if (tail / pixelCount > 0.92) return 0;
	for (let index = 0; index < tail; index += 1) {
		pixels[queue[index] * 4 + 3] = 0;
	}
	return tail;

	function addBackgroundPixel(pixelIndex) {
		if (queued[pixelIndex] || !isBackground(pixelIndex)) return;
		queued[pixelIndex] = 1;
		queue[tail++] = pixelIndex;
	}
};
