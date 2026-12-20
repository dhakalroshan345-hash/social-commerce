import assert from "node:assert/strict";
import test from "node:test";
import { removeWhiteImageBackground } from "./removeWhiteImageBackground.js";

const createPixels = (width, height, color) => {
	const pixels = new Uint8ClampedArray(width * height * 4);
	for (let index = 0; index < width * height; index += 1) {
		pixels.set([...color, 255], index * 4);
	}
	return pixels;
};

test("removes a connected white photo background and keeps the isolated product", () => {
	const width = 9;
	const height = 9;
	const pixels = createPixels(width, height, [255, 255, 255]);
	for (let y = 2; y <= 6; y += 1) {
		for (let x = 2; x <= 6; x += 1) {
			pixels.set([75, 96, 114, 255], (y * width + x) * 4);
		}
	}
	pixels.set([250, 250, 250, 255], (4 * width + 4) * 4);

	const removed = removeWhiteImageBackground(pixels, width, height);

	assert.equal(removed, 56);
	assert.equal(pixels[3], 0);
	assert.equal(pixels[(4 * width + 4) * 4 + 3], 255);
	assert.equal(pixels[(4 * width + 4) * 4], 250);
});

test("leaves images without a white edge background unchanged", () => {
	const pixels = createPixels(5, 5, [70, 85, 100]);

	assert.equal(removeWhiteImageBackground(pixels, 5, 5), 0);
	assert.equal(pixels[3], 255);
});

test("removes a neutral gray photo background while preserving a saturated garment", () => {
	const width = 9;
	const height = 9;
	const pixels = createPixels(width, height, [200, 200, 200]);
	for (let y = 2; y <= 6; y += 1) {
		for (let x = 2; x <= 6; x += 1) {
			pixels.set([208, 22, 46, 255], (y * width + x) * 4);
		}
	}

	const removed = removeWhiteImageBackground(pixels, width, height);

	assert.equal(removed, 56);
	assert.equal(pixels[3], 0);
	assert.equal(pixels[(4 * width + 4) * 4 + 3], 255);
	assert.equal(pixels[(4 * width + 4) * 4], 208);
});
