/* eslint react/no-unknown-property: "off" */
import { useEffect, useMemo, useRef } from "react";
import {
	Detailed,
	Image,
	KeyboardControls,
	Text,
	useTexture,
	useKeyboardControls,
} from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import {
	CanvasTexture,
	DoubleSide,
	PlaneGeometry,
	Shape,
	SRGBColorSpace,
	Vector3,
} from "three";
import { movementControls } from "./movementControls";
import { getProductPresentation, presentationRoom } from "./productPresentation";
import { optimizeProductImageUrl } from "./optimizeProductImageUrl";
import { removeWhiteImageBackground } from "./removeWhiteImageBackground";

const departmentStyle = {
	atrium: { accent: "#c7a875", title: "THE SOCIAL HOUSE", floor: "#51565a" },
	electronics: { accent: "#74d8f3", title: "TECH & SOUND", floor: "#48535b" },
	gaming: { accent: "#a99aff", title: "GAMING STUDIO", floor: "#4b4659" },
	fashion: { accent: "#d3ae7d", title: "THE WARDROBE", floor: "#76583f" },
	home: { accent: "#d4bd91", title: "LIVING EDIT", floor: "#575149" },
	art: { accent: "#c8a9ff", title: "ART & OBJECTS", floor: "#51495b" },
	beauty: { accent: "#f0a8a8", title: "BEAUTY STUDIO", floor: "#59494e" },
	sports: { accent: "#9bc9a6", title: "OUTDOOR & SPORT", floor: "#47544e" },
	toys: { accent: "#edc17a", title: "PLAY ROOM", floor: "#565044" },
};

const Metal = ({ color = "#7e8993", metalness = 0.72 }) => (
	<meshStandardMaterial color={color} metalness={metalness} roughness={0.28} />
);

const Stone = ({ color = "#33373b" }) => (
	<meshStandardMaterial color={color} roughness={0.48} metalness={0.18} />
);

const garmentShape = (() => {
	const shape = new Shape();
	shape.moveTo(-0.43, -0.58);
	shape.lineTo(-0.46, 0.28);
	shape.lineTo(-0.73, 0.12);
	shape.lineTo(-0.88, 0.5);
	shape.lineTo(-0.38, 0.82);
	shape.lineTo(-0.16, 0.62);
	shape.quadraticCurveTo(0, 0.52, 0.16, 0.62);
	shape.lineTo(0.38, 0.82);
	shape.lineTo(0.88, 0.5);
	shape.lineTo(0.73, 0.12);
	shape.lineTo(0.46, 0.28);
	shape.lineTo(0.43, -0.58);
	shape.lineTo(-0.43, -0.58);
	return shape;
})();

const dressShape = (() => {
	const shape = new Shape();
	shape.moveTo(-0.3, 0.78);
	shape.lineTo(-0.42, 0.48);
	shape.lineTo(-0.62, 0.56);
	shape.lineTo(-0.82, 0.34);
	shape.lineTo(-0.58, 0.12);
	shape.lineTo(-0.48, -0.02);
	shape.lineTo(-0.72, -0.82);
	shape.quadraticCurveTo(0, -0.94, 0.72, -0.82);
	shape.lineTo(0.48, -0.02);
	shape.lineTo(0.58, 0.12);
	shape.lineTo(0.82, 0.34);
	shape.lineTo(0.62, 0.56);
	shape.lineTo(0.42, 0.48);
	shape.lineTo(0.3, 0.78);
	shape.lineTo(-0.3, 0.78);
	return shape;
})();

const pantsShape = (() => {
	const shape = new Shape();
	shape.moveTo(-0.42, 0.8);
	shape.lineTo(0.42, 0.8);
	shape.lineTo(0.39, 0.16);
	shape.lineTo(0.2, 0.08);
	shape.lineTo(0.34, -0.82);
	shape.lineTo(0.03, -0.82);
	shape.lineTo(0, -0.08);
	shape.lineTo(-0.03, -0.82);
	shape.lineTo(-0.34, -0.82);
	shape.lineTo(-0.2, 0.08);
	shape.lineTo(-0.39, 0.16);
	shape.closePath();
	return shape;
})();

const skirtShape = (() => {
	const shape = new Shape();
	shape.moveTo(-0.34, 0.72);
	shape.lineTo(0.34, 0.72);
	shape.lineTo(0.76, -0.78);
	shape.quadraticCurveTo(0, -0.9, -0.76, -0.78);
	shape.closePath();
	return shape;
})();

const outerwearShape = (() => {
	const shape = new Shape();
	shape.moveTo(-0.36, -0.84);
	shape.lineTo(-0.4, 0.24);
	shape.lineTo(-0.62, 0.13);
	shape.lineTo(-0.8, 0.52);
	shape.lineTo(-0.39, 0.84);
	shape.lineTo(-0.16, 0.62);
	shape.quadraticCurveTo(0, 0.54, 0.16, 0.62);
	shape.lineTo(0.39, 0.84);
	shape.lineTo(0.8, 0.52);
	shape.lineTo(0.62, 0.13);
	shape.lineTo(0.4, 0.24);
	shape.lineTo(0.36, -0.84);
	shape.closePath();
	return shape;
})();

const garmentShapeFor = (product) => {
	const searchText = `${product.name || ""} ${product.description || ""}`;
	if (/\b(dress|gown|maxi)\b/i.test(searchText)) return dressShape;
	if (/\b(pants|jeans|trousers|leggings)\b/i.test(searchText)) return pantsShape;
	if (/\b(skirt)\b/i.test(searchText)) return skirtShape;
	if (/\b(coat|jacket|blazer|hoodie|sweater|cardigan)\b/i.test(searchText)) return outerwearShape;
	return garmentShape;
};

const shoeShape = (() => {
	const shape = new Shape();
	shape.moveTo(-0.56, -0.12);
	shape.lineTo(-0.52, 0.06);
	shape.lineTo(-0.32, 0.1);
	shape.lineTo(-0.18, 0.28);
	shape.lineTo(0.06, 0.22);
	shape.lineTo(0.18, 0.04);
	shape.quadraticCurveTo(0.42, -0.02, 0.58, -0.1);
	shape.quadraticCurveTo(0.68, -0.16, 0.58, -0.2);
	shape.lineTo(-0.42, -0.2);
	shape.quadraticCurveTo(-0.58, -0.2, -0.56, -0.12);
	return shape;
})();

const Floor = ({ color, timber }) => (
	<>
		<mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.07, 0]} receiveShadow>
			<planeGeometry args={[26, 34]} />
			<meshStandardMaterial color={color} roughness={timber ? 0.62 : 0.34} metalness={0.04} />
		</mesh>
		{timber ? (
			Array.from({ length: 19 }, (_, index) => (
				<mesh
					key={index}
					rotation={[-Math.PI / 2, 0, 0]}
					position={[0, -0.045, -16.1 + index * 1.72]}
				>
					<planeGeometry args={[25.8, 1.68]} />
					<meshStandardMaterial
						color={["#8b694b", "#795b42", "#93704f", "#806045"][index % 4]}
						roughness={0.58}
						metalness={0.02}
					/>
				</mesh>
			))
		) : (
			<>
				<mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.055, 0]}>
					<planeGeometry args={[4.2, 31]} />
					<meshStandardMaterial color="#343a3e" roughness={0.42} metalness={0.16} />
				</mesh>
				{[-9, -6, -3, 0, 3, 6, 9].map((z) => (
					<mesh key={z} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.05, z]}>
						<planeGeometry args={[25, 0.018]} />
						<meshBasicMaterial color="#ffffff" transparent opacity={0.09} />
					</mesh>
				))}
			</>
		)}
	</>
);

const StoreArchitecture = ({ department }) => {
	const style = departmentStyle[department] || departmentStyle.atrium;
	const isFashion = department === "fashion";
	return (
		<>
			<Floor color={style.floor} timber={isFashion} />
			<mesh position={[0, 4.65, -12]} receiveShadow>
				<boxGeometry args={[25, 0.3, 0.35]} />
				<meshStandardMaterial color={isFashion ? "#343537" : "#252b30"} roughness={0.52} />
			</mesh>
			{[-12, 12].map((x) => (
				<mesh key={x} position={[x, 2.45, -1]} receiveShadow>
					<boxGeometry args={[0.24, 4.9, 24]} />
					<meshStandardMaterial color={isFashion ? "#b29b7a" : "#20262b"} roughness={0.76} />
				</mesh>
			))}
			<mesh position={[0, 2.4, -12]} receiveShadow>
				<boxGeometry args={[24, 4.8, 0.25]} />
				<meshStandardMaterial color={isFashion ? "#c4ae8d" : "#252b30"} roughness={0.74} />
			</mesh>

			{isFashion && (
				<>
					<mesh position={[0, 4.86, 0]}>
						<boxGeometry args={[23.8, 0.16, 23.8]} />
						<meshStandardMaterial color="#d8c8ad" roughness={0.88} />
					</mesh>
					<mesh position={[11.82, 2.45, -1]}>
						<boxGeometry args={[0.08, 4.3, 21]} />
						<meshStandardMaterial color="#d4c3a7" roughness={0.85} />
					</mesh>
					{[-9, -5, -1, 3, 7].map((z) => (
						<mesh key={z} position={[11.76, 2.45, z]}>
							<boxGeometry args={[0.025, 4.25, 0.035]} />
							<meshStandardMaterial color="#a68a67" roughness={0.8} />
						</mesh>
					))}
				</>
			)}

			{/* Shopfront glazing and mullions */}
			{[-10.5, -7, 7, 10.5].map((x) => (
				<mesh key={x} position={[x, 2.2, 11.84]}>
					<boxGeometry args={[0.045, 4.1, 0.04]} />
					<Metal color="#9aa7ad" />
				</mesh>
			))}
			{[-0.15, 4.5].map((y) => (
				<mesh key={y} position={[0, y, 11.84]}>
					<boxGeometry args={[23.8, 0.06, 0.05]} />
					<Metal color="#9aa7ad" />
				</mesh>
			))}
			<mesh position={[-10.8, 2.1, 11.79]}>
				<boxGeometry args={[1.5, 3.8, 0.06]} />
				<meshPhysicalMaterial color="#9ecde0" transmission={0.78} roughness={0.08} thickness={0.04} />
			</mesh>
			<mesh position={[10.8, 2.1, 11.79]}>
				<boxGeometry args={[1.5, 3.8, 0.06]} />
				<meshPhysicalMaterial color="#9ecde0" transmission={0.78} roughness={0.08} thickness={0.04} />
			</mesh>

			{/* Ceiling rafts and architectural lighting */}
			{[-7, -1, 5].map((z) => (
				<group key={z} position={[0, 4.42, z]}>
					<mesh>
						<boxGeometry args={[15, 0.12, 1.15]} />
						<meshStandardMaterial color={isFashion ? "#c8b596" : "#363b3e"} roughness={0.58} />
					</mesh>
					<mesh position={[0, -0.075, 0]}>
						<boxGeometry args={[12.5, 0.025, 0.055]} />
						<meshBasicMaterial color="#fff4d6" />
					</mesh>
					<pointLight
						position={[0, -0.22, 0]}
						intensity={isFashion ? 11 : 16}
						distance={11}
						color="#fff1d2"
					/>
				</group>
			))}

			{/* Backlit department sign integrated into the rear wall */}
			<mesh position={[0, 3.35, -11.82]}>
				<boxGeometry args={[7.4, 1.35, 0.1]} />
				<meshStandardMaterial color={isFashion ? "#9b7854" : "#252a30"} roughness={0.42} />
			</mesh>
			<Text
				position={[0, 3.42, -11.75]}
				fontSize={0.34}
				maxWidth={6.7}
				anchorX="center"
				anchorY="middle"
				color={style.accent}
				letterSpacing={0.12}
			>
				{style.title}
			</Text>
			<mesh position={[0, 2.55, -11.79]}>
				<boxGeometry args={[10.8, 0.025, 0.08]} />
				<meshBasicMaterial color={style.accent} />
			</mesh>
			<ambientLight intensity={isFashion ? 0.82 : 0.85} />
			<hemisphereLight args={["#eef5ff", "#5a5148", isFashion ? 0.72 : 1.15]} />
			<directionalLight
				position={[-5, 9, 7]}
				color="#fff5df"
				intensity={isFashion ? 1.6 : 2}
				castShadow
				shadow-mapSize-width={1024}
				shadow-mapSize-height={1024}
				shadow-camera-left={-15}
				shadow-camera-right={15}
				shadow-camera-top={12}
				shadow-camera-bottom={-12}
			/>
		</>
	);
};

const ImageScreen = ({ product, position, rotation = [0, 0, 0], size = [0.86, 0.74] }) => (
	<group position={position} rotation={rotation}>
		<mesh position={[0, 0, -0.045]}>
			<boxGeometry args={[size[0] + 0.14, size[1] + 0.14, 0.08]} />
			<meshStandardMaterial color="#252b32" roughness={0.28} metalness={0.4} />
		</mesh>
		<mesh position={[0, 0, -0.002]}>
			<planeGeometry args={[size[0] + 0.045, size[1] + 0.045]} />
			<meshBasicMaterial color="#171c21" />
		</mesh>
		{product.imageUrl ? (
			<Image
				url={optimizeProductImageUrl(product.imageUrl)}
				position={[0, 0, 0.012]}
				scale={size}
				toneMapped={false}
			/>
		) : (
			<mesh position={[0, 0, 0.012]}>
				<planeGeometry args={size} />
				<meshStandardMaterial color="#42464a" />
			</mesh>
		)}
	</group>
);

const TexturedGarment = ({
	product,
	position = [0, 1.38, 0.12],
	scale = [1, 1, 1],
}) => {
	const texture = useTexture(optimizeProductImageUrl(product.imageUrl));
	texture.colorSpace = SRGBColorSpace;
	const displayTexture = useMemo(() => {
		const image = texture.image;
		const imageWidth = image?.naturalWidth || image?.width;
		const imageHeight = image?.naturalHeight || image?.height;
		if (!imageWidth || !imageHeight || typeof document === "undefined") return texture;

		const imageScale = Math.min(1, 384 / Math.max(imageWidth, imageHeight));
		const canvas = document.createElement("canvas");
		canvas.width = Math.max(1, Math.round(imageWidth * imageScale));
		canvas.height = Math.max(1, Math.round(imageHeight * imageScale));
		const context = canvas.getContext("2d", { willReadFrequently: true });
		if (!context) {
			console.warn("Could not create a canvas for a product image; using its original texture.");
			return texture;
		}

		try {
			context.drawImage(image, 0, 0, canvas.width, canvas.height);
			const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
			const removedPixels = removeWhiteImageBackground(
				imageData.data,
				canvas.width,
				canvas.height,
			);
			if (!removedPixels) return texture;

			context.putImageData(imageData, 0, 0);
			const cutoutTexture = new CanvasTexture(canvas);
			cutoutTexture.colorSpace = SRGBColorSpace;
			cutoutTexture.anisotropy = 4;
			cutoutTexture.needsUpdate = true;
			return cutoutTexture;
		} catch (error) {
			console.warn("Could not remove the white background from a product image:", error.message);
			return texture;
		}
	}, [texture]);
	const imageAspect = displayTexture.image?.width && displayTexture.image?.height
		? displayTexture.image.width / displayTexture.image.height
		: 0.76;
	const imageWidth = Math.min(1.45, 1.45 * imageAspect);
	const imageHeight = imageWidth / imageAspect;
	const garmentGeometry = useMemo(() => {
		const geometry = new PlaneGeometry(imageWidth, imageHeight, 12, 16);
		const vertices = geometry.attributes.position;
		for (let index = 0; index < vertices.count; index += 1) {
			const x = vertices.getX(index) / (imageWidth / 2);
			const y = vertices.getY(index) / (imageHeight / 2);
			const fold = Math.sin((x + 1) * Math.PI * 3) * 0.012 * (1 - Math.abs(y));
			vertices.setZ(index, 0.045 * (1 - x * x) + fold);
		}
		geometry.computeVertexNormals();
		return geometry;
	}, [imageHeight, imageWidth]);

	useEffect(
		() => () => {
			garmentGeometry.dispose();
			if (displayTexture !== texture) displayTexture.dispose();
		},
		[displayTexture, garmentGeometry, texture],
	);

	return (
		<group position={position} scale={scale}>
			<mesh position={[0, 0, 0.064]} geometry={garmentGeometry} castShadow>
				<meshStandardMaterial
					map={displayTexture}
					side={DoubleSide}
					transparent
					alphaTest={0.08}
					roughness={0.92}
				/>
			</mesh>
		</group>
	);
};

const TexturedShoe = ({ product }) => {
	const texture = useTexture(optimizeProductImageUrl(product.imageUrl));
	texture.colorSpace = SRGBColorSpace;

	return (
			<mesh rotation={[-Math.PI / 2, 0, 0]} castShadow>
				<extrudeGeometry
					args={[shoeShape, {
						depth: 0.24,
						bevelEnabled: true,
						bevelSegments: 2,
						steps: 1,
						bevelSize: 0.025,
						bevelThickness: 0.025,
					}]}
				/>
				<meshBasicMaterial map={texture} side={DoubleSide} toneMapped={false} />
			</mesh>
	);
};

const ShoeDisplay = ({ product, color = "#8b806f" }) =>
	product.imageUrl ? (
		<TexturedShoe product={product} />
	) : (
		<mesh rotation={[-Math.PI / 2, 0, 0]} castShadow>
			<extrudeGeometry
				args={[shoeShape, {
					depth: 0.24,
					bevelEnabled: true,
					bevelSegments: 2,
					steps: 1,
					bevelSize: 0.025,
					bevelThickness: 0.025,
				}]}
			/>
			<meshStandardMaterial color={color} roughness={0.66} />
		</mesh>
	);

const ApparelFixture = ({ product, accent, rotation }) => (
	<group rotation={[0, rotation, 0]}>
		{/* Clothing rail and weighted feet */}
		{[-0.64, 0.64].map((x) => (
			<group key={x} position={[x, 0, 0]}>
				<mesh position={[0, 0.08, 0]}>
					<cylinderGeometry args={[0.22, 0.22, 0.08, 20]} />
					<Metal color="#31383b" />
				</mesh>
				<mesh position={[0, 1.3, 0]}>
					<cylinderGeometry args={[0.035, 0.045, 2.45, 10]} />
					<Metal />
				</mesh>
			</group>
		))}
		<mesh position={[0, 2.47, 0]}>
			<cylinderGeometry args={[0.035, 0.035, 1.52, 10]} />
			<Metal />
		</mesh>
		<mesh position={[0, 2.38, 0]}>
			<torusGeometry args={[0.1, 0.025, 6, 12, Math.PI]} />
			<Metal />
		</mesh>
		{/* Tailored garment silhouette */}
		{product.imageUrl ? (
			<TexturedGarment product={product} />
		) : (
			<mesh position={[0, 1.38, 0.08]} castShadow>
				<shapeGeometry args={[garmentShapeFor(product)]} />
				<meshStandardMaterial color={accent} roughness={0.82} side={DoubleSide} />
			</mesh>
		)}
		<mesh position={[0, 1.91, 0.08]} rotation={[0, 0, Math.PI / 2]}>
			<torusGeometry args={[0.32, 0.025, 6, 16, Math.PI]} />
			<Metal color="#d7d0c4" />
		</mesh>
		<mesh position={[0, 0.16, 0.18]}>
			<boxGeometry args={[1.62, 0.16, 1.12]} />
			<Stone color="#383c3d" />
		</mesh>
	</group>
);

const ShoeFixture = ({ product, rotation }) => (
	<group rotation={[0, rotation, 0]}>
		<mesh position={[0, 0.08, 0]}>
			<boxGeometry args={[1.9, 0.16, 1.15]} />
			<Stone color="#393a37" />
		</mesh>
		{[0.55, 1.25, 1.95].map((y, index) => (
			<group key={y}>
				<mesh position={[0, y, 0]}>
					<boxGeometry args={[1.75, 0.11, 0.9]} />
					<Stone color={index === 2 ? "#494239" : "#353330"} />
				</mesh>
				{[-0.34, 0.32].map((x, shoeIndex) => (
					<group
						key={x}
						position={[x, y + 0.065, shoeIndex ? 0.2 : -0.12]}
						rotation={[0, shoeIndex ? 0.16 : -0.12, 0]}
						scale={0.72}
					>
						{index === 2 ? (
							<ShoeDisplay product={product} color={shoeIndex ? "#72695e" : "#9c876b"} />
						) : null}
					</group>
				))}
			</group>
		))}
	</group>
);

const HangingGarment = ({ product, index, count, spacing, selected, rotation, onSelect }) => {
	const tilt = (index % 3 - 1) * 0.055;

	return (
		<group
			position={[(index - (count - 1) / 2) * spacing, 0, -8.52]}
			rotation={[0, selected ? rotation : tilt, 0]}
			onClick={(event) => {
				event.stopPropagation();
				onSelect(product);
			}}
		>
			<mesh position={[0, 2.28, 0.05]}>
				<torusGeometry args={[0.075, 0.014, 8, 14, Math.PI]} />
				<Metal color="#9d9a91" />
			</mesh>
			<mesh position={[0, 2.12, 0.08]} rotation={[0, 0, Math.PI / 2]}>
				<cylinderGeometry args={[0.018, 0.026, 0.72, 8]} />
				<meshStandardMaterial color="#a47c54" roughness={0.45} />
			</mesh>
			{[-0.22, 0.22].map((x) => (
				<mesh
					key={x}
					position={[x * 0.52, 2.055, 0.08]}
					rotation={[0, 0, x < 0 ? -0.52 : 0.52]}
				>
					<cylinderGeometry args={[0.014, 0.02, 0.53, 8]} />
					<meshStandardMaterial color="#a47c54" roughness={0.45} />
				</mesh>
			))}
			{product.imageUrl ? (
				<TexturedGarment
					product={product}
					position={[0, 1.22, 0.12]}
					scale={[1.5, 1.4, 1]}
				/>
			) : (
				<mesh position={[0, 1.22, 0.12]}>
					<shapeGeometry args={[garmentShapeFor(product)]} />
					<meshStandardMaterial color="#62666b" roughness={0.82} side={DoubleSide} />
				</mesh>
			)}
		</group>
	);
};

const FashionBoutique = ({ products, selectedProduct, rotation, onSelect }) => {
	const garments = products.filter((product) =>
		["apparel", "fashion"].includes(getProductPresentation(product)),
	);
	const shoes = products.filter((product) => getProductPresentation(product) === "footwear");
	const rackWidth = Math.min(11.3, Math.max(3.2, garments.length * 1.8 + 1.2));
	const rackHalfWidth = rackWidth / 2;
	const garmentSpacing = Math.min(
		1.55,
		(rackWidth - 1.3) / Math.max(garments.length - 1, 1),
	);

	return (
		<>
			<group>
				<mesh position={[0, 2.42, -9.58]}>
					<boxGeometry args={[20.6, 4.76, 0.3]} />
					<meshStandardMaterial color="#b9a17f" roughness={0.78} />
				</mesh>
				<mesh position={[0, 2.42, -9.39]}>
					<boxGeometry args={[19.9, 4.46, 0.1]} />
					<meshStandardMaterial color="#dfd2bd" roughness={0.92} />
				</mesh>
				<mesh position={[0, 4.72, -9.02]}>
					<boxGeometry args={[20.8, 0.18, 0.95]} />
					<meshStandardMaterial color="#9b7854" roughness={0.58} />
				</mesh>
				{[-9.55, -6.5, 6.5, 9.55].map((x) => (
					<group key={x}>
						<mesh position={[x, 2.38, -9.07]}>
							<boxGeometry args={[0.16, 4.45, 0.68]} />
							<meshStandardMaterial color="#a78966" roughness={0.62} />
						</mesh>
						<mesh position={[x, 0.15, -8.95]}>
							<boxGeometry args={[0.22, 0.22, 0.86]} />
							<meshStandardMaterial color="#8f7150" roughness={0.62} />
						</mesh>
					</group>
				))}
				{[-8.05, 8.05].map((x) =>
					[0.62, 1.36, 2.1, 2.84, 3.58].map((y) => (
						<mesh key={`${x}-${y}`} position={[x, y, -8.95]}>
							<boxGeometry args={[2.85, 0.1, 0.74]} />
							<meshStandardMaterial color="#a78966" roughness={0.62} />
						</mesh>
					)),
				)}
				<mesh position={[0, 4.04, -8.92]}>
					<boxGeometry args={[rackWidth + 1, 0.14, 0.82]} />
					<meshStandardMaterial color="#b3946e" roughness={0.6} />
				</mesh>
				{[-1, 1].map((side) => (
					<group key={side} position={[side * (rackHalfWidth + 0.78), 0, -8.95]}>
						<mesh position={[0, 2.15, 0]}>
							<boxGeometry args={[0.14, 4.16, 0.72]} />
							<meshStandardMaterial color="#a78966" roughness={0.62} />
						</mesh>
						{garments.length <= 4 && (
							<>
								<mesh position={[0, 0.62, 0.03]}>
									<boxGeometry args={[1.42, 0.82, 0.76]} />
									<meshStandardMaterial color="#9b7854" roughness={0.68} />
								</mesh>
								{[0.43, 0.77].map((y) => (
									<mesh key={y} position={[0, y, 0.43]}>
										<boxGeometry args={[1.32, 0.3, 0.05]} />
										<meshStandardMaterial color="#c6aa82" roughness={0.6} />
									</mesh>
								))}
								{[0.43, 0.77].map((y) => (
									<mesh key={`handle-${y}`} position={[0, y, 0.47]}>
										<boxGeometry args={[0.22, 0.025, 0.035]} />
										<Metal color="#9a7951" />
									</mesh>
								))}
							</>
						)}
					</group>
				))}
				{[-rackHalfWidth, rackHalfWidth].map((x) => (
					<mesh key={x} position={[x, 1.32, -8.56]}>
						<cylinderGeometry args={[0.035, 0.045, 2.28, 12]} />
						<Metal color="#a9845b" />
					</mesh>
				))}
				<mesh position={[0, 2.34, -8.57]} rotation={[0, 0, Math.PI / 2]}>
					<cylinderGeometry args={[0.045, 0.045, rackWidth, 16]} />
					<Metal color="#8f704d" />
				</mesh>
				<mesh position={[0, 0.14, -9.04]}>
					<boxGeometry args={[rackWidth + 1.2, 0.16, 0.82]} />
					<meshStandardMaterial color="#9d7c58" roughness={0.66} />
				</mesh>
			</group>
			{garments.map((product, index) => (
				<HangingGarment
					key={product._id}
					product={product}
					index={index}
					count={garments.length}
					spacing={garmentSpacing}
					selected={selectedProduct?._id === product._id}
					rotation={rotation}
					onSelect={onSelect}
				/>
			))}
			{shoes.length > 0 && (
				shoes.map((product, index) => {
					const side = Math.floor(index / 4) === 0 ? -8.05 : 8.05;
					const shelf = index % 4;
					return (
						<group
							key={product._id}
							position={[side, 0.7 + shelf * 0.74, -8.4]}
							rotation={[0, selectedProduct?._id === product._id ? rotation : 0, 0]}
							onClick={(event) => {
								event.stopPropagation();
								onSelect(product);
							}}
						>
							<mesh position={[0, -0.06, 0]}>
								<boxGeometry args={[2.85, 0.1, 0.82]} />
								<meshStandardMaterial color="#a78966" roughness={0.62} />
							</mesh>
							<group scale={0.72}>
								<ShoeDisplay product={product} />
							</group>
						</group>
					);
				})
			)}
		</>
	);
};

const ElectronicsFixture = ({ product, rotation }) => (
	<group rotation={[0, rotation, 0]}>
		<mesh position={[0, 0.58, 0]}>
			<boxGeometry args={[2.05, 0.16, 1.4]} />
			<Stone color="#353a3e" />
		</mesh>
		{[-0.78, 0.78].map((x) => (
			<mesh key={x} position={[x, 0.28, 0]}>
				<boxGeometry args={[0.08, 0.5, 1.1]} />
				<Metal color="#343b41" />
			</mesh>
		))}
		<mesh position={[0, 0.95, -0.34]} rotation={[-0.16, 0, 0]}>
			<boxGeometry args={[1.1, 0.72, 0.09]} />
			<meshStandardMaterial color="#22282f" roughness={0.22} metalness={0.45} />
		</mesh>
		{/* Product image is displayed by the built-in counter screen */}
		<ImageScreen
			product={product}
			position={[0, 0.96, -0.285]}
			rotation={[-0.16, 0, 0]}
			size={[0.94, 0.55]}
		/>
		<mesh position={[0, 0.72, 0.24]} rotation={[-0.08, 0, 0]}>
			<boxGeometry args={[0.9, 0.045, 0.55]} />
			<meshStandardMaterial color="#313944" roughness={0.3} metalness={0.45} />
		</mesh>
		<mesh position={[0, 0.73, 0.24]}>
			<boxGeometry args={[0.54, 0.02, 0.28]} />
			<meshStandardMaterial color="#8fcce0" emissive="#376c80" emissiveIntensity={0.14} />
		</mesh>
	</group>
);

const CategoryFixture = ({ product, rotation, accent, presentation }) => (
	<group rotation={[0, rotation, 0]}>
		{presentation === "home" ? (
			<>
				<mesh position={[0, 0.7, 0.1]}>
					<boxGeometry args={[1.8, 0.9, 0.85]} />
					<meshStandardMaterial color="#373532" roughness={0.7} />
				</mesh>
				<mesh position={[0, 1.18, 0.1]}>
					<boxGeometry args={[1.65, 0.12, 0.8]} />
					<Stone color="#554a3b" />
				</mesh>
				{[-0.62, 0.62].map((x) => (
					<mesh key={x} position={[x, 0.24, 0.1]}>
						<boxGeometry args={[0.1, 0.42, 0.72]} />
						<Metal color="#8b7557" />
					</mesh>
				))}
			</>
		) : presentation === "beauty" ? (
			<>
				<mesh position={[0, 0.48, 0]}>
					<boxGeometry args={[1.9, 0.12, 1.2]} />
					<Stone color="#353538" />
				</mesh>
				{[-0.5, 0, 0.5].map((x, index) => (
					<group key={x} position={[x, 0.75 + index % 2 * 0.08, 0.1]}>
						<mesh>
							<cylinderGeometry args={[0.16, 0.19, 0.5, 16]} />
							<meshPhysicalMaterial color={["#8b6770", "#8b8069", "#536e72"][index]} roughness={0.32} />
						</mesh>
						<mesh position={[0, 0.29, 0]}>
							<cylinderGeometry args={[0.1, 0.1, 0.1, 12]} />
							<Metal color="#b49b72" />
						</mesh>
					</group>
				))}
			</>
		) : presentation === "sports" ? (
			<>
				{[-0.82, 0.82].map((x) => (
					<mesh key={x} position={[x, 1, 0]}>
						<cylinderGeometry args={[0.035, 0.045, 1.9, 8]} />
						<Metal color="#515b55" />
					</mesh>
				))}
				{[0.35, 0.95, 1.55].map((y) => (
					<mesh key={y} position={[0, y, 0]}>
						<boxGeometry args={[1.7, 0.07, 0.9]} />
						<Stone color="#3f4843" />
					</mesh>
				))}
			</>
		) : presentation === "toys" ? (
			<>
				<mesh position={[0, 0.42, 0]}>
					<boxGeometry args={[1.75, 0.12, 1.05]} />
					<Stone color="#3b3630" />
				</mesh>
				{[-0.42, 0.42].map((x, index) => (
					<mesh key={x} position={[x, 0.78, 0.08]} rotation={[0.08, index * 0.18, 0.04]}>
						<boxGeometry args={[0.42, 0.55, 0.42]} />
						<meshStandardMaterial color={index ? "#6d596e" : "#96734d"} roughness={0.5} />
					</mesh>
				))}
			</>
		) : (
			<>
				<mesh position={[0, 0.38, 0]}>
					<boxGeometry args={[1.55, 0.1, 1.05]} />
					<Stone color="#363438" />
				</mesh>
				{[-0.52, 0.52].map((x) => (
					<mesh key={x} position={[x, 0.21, 0]}>
						<boxGeometry args={[0.08, 0.3, 0.08]} />
						<Metal color="#514a42" />
					</mesh>
				))}
			</>
		)}
		<ImageScreen
			product={product}
			position={[0, presentation === "art" ? 1.9 : 1.48, -0.55]}
			size={presentation === "art" ? [1.12, 1.12] : [0.95, 0.72]}
		/>
		<mesh position={[0, 0.03, 0]}>
			<cylinderGeometry args={[1.55, 1.6, 0.06, 32]} />
			<meshStandardMaterial color={accent} roughness={0.55} metalness={0.08} />
		</mesh>
	</group>
);

const Fixture = ({ product, selected, rotation, onSelect, index }) => {
	const presentation = getProductPresentation(product);
	const accent = departmentStyle[presentationRoom[presentation]]?.accent || "#c7a875";
	const x = (index % 2 === 0 ? -1 : 1) * 2.2;
	const z = 4 - Math.floor(index / 2) * 4.6;
	const productRotation = selected ? rotation : 0;
	let productForm;

	if (presentation === "apparel" || presentation === "fashion") {
		productForm = <ApparelFixture product={product} accent={accent} rotation={productRotation} />;
	} else if (presentation === "footwear") {
		productForm = <ShoeFixture product={product} rotation={productRotation} />;
	} else if (presentation === "electronics") {
		productForm = <ElectronicsFixture product={product} rotation={productRotation} />;
	} else {
		productForm = (
			<CategoryFixture
				product={product}
				rotation={productRotation}
				accent={accent}
				presentation={presentation}
			/>
		);
	}

	return (
		<group
			position={[x, 0, z]}
			onClick={(event) => {
				event.stopPropagation();
				onSelect(product);
			}}
		>
			<mesh position={[0, 0.02, 0]} receiveShadow>
				<cylinderGeometry args={[1.55, 1.6, 0.06, 32]} />
				<meshStandardMaterial color={selected ? accent : "#b9b5ae"} roughness={0.48} />
			</mesh>
			<Detailed distances={[0, 15, 28]}>
				{productForm}
				<mesh position={[0, 0.9, 0]}>
					<boxGeometry args={[0.32, 0.32, 0.32]} />
					<meshStandardMaterial color={accent} roughness={0.75} />
				</mesh>
				<mesh position={[0, 0.9, 0]}>
					<icosahedronGeometry args={[0.24, 0]} />
					<meshStandardMaterial color={accent} roughness={0.75} />
				</mesh>
			</Detailed>
			<mesh position={[0, 0.08, 0]} rotation={[-Math.PI / 2, 0, 0]}>
				<ringGeometry args={[1.38, 1.43, 32]} />
				<meshBasicMaterial color={accent} transparent opacity={selected ? 0.9 : 0.4} />
			</mesh>
		</group>
	);
};

const Navigation = () => {
	const [subscribe, getKeys] = useKeyboardControls();
	const { camera, gl, invalidate } = useThree();
	const dragState = useRef(null);

	useEffect(() => {
		camera.rotation.order = "YXZ";
		const direction = camera.getWorldDirection(new Vector3());
		const angles = {
			yaw: Math.atan2(-direction.x, -direction.z),
			pitch: Math.asin(direction.y),
		};
		camera.rotation.set(angles.pitch, angles.yaw, 0, "YXZ");

		const canvas = gl.domElement;
		const previousCursor = canvas.style.cursor;
		canvas.style.cursor = "grab";
		const onPointerDown = (event) => {
			if (event.button !== 0) return;
			dragState.current = {
				pointerId: event.pointerId,
				x: event.clientX,
				y: event.clientY,
				startX: event.clientX,
				startY: event.clientY,
				moved: false,
			};
		};
		const onPointerMove = (event) => {
			const drag = dragState.current;
			if (!drag || drag.pointerId !== event.pointerId) return;

			const deltaX = event.clientX - drag.x;
			const deltaY = event.clientY - drag.y;
			drag.x = event.clientX;
			drag.y = event.clientY;
			if (
				!drag.moved &&
				Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < 4
			) {
				return;
			}

			drag.moved = true;
			angles.yaw += deltaX * 0.003;
			angles.pitch = Math.max(-0.55, Math.min(0.55, angles.pitch - deltaY * 0.003));
			camera.rotation.set(angles.pitch, angles.yaw, 0, "YXZ");
			canvas.style.cursor = "grabbing";
			invalidate();
		};
		const onPointerUp = (event) => {
			if (dragState.current?.pointerId !== event.pointerId) return;
			dragState.current = null;
			canvas.style.cursor = "grab";
		};

		canvas.addEventListener("pointerdown", onPointerDown);
		window.addEventListener("pointermove", onPointerMove);
		window.addEventListener("pointerup", onPointerUp);
		window.addEventListener("pointercancel", onPointerUp);
		const unsubscribe = subscribe(
			(state) => state.forward || state.backward || state.left || state.right,
			(active) => {
				if (active) invalidate();
			},
		);
		return () => {
			unsubscribe();
			canvas.removeEventListener("pointerdown", onPointerDown);
			window.removeEventListener("pointermove", onPointerMove);
			window.removeEventListener("pointerup", onPointerUp);
			window.removeEventListener("pointercancel", onPointerUp);
			canvas.style.cursor = previousCursor;
		};
	}, [camera, gl, invalidate, subscribe]);

	useFrame((_, delta) => {
		const keys = getKeys();
		if (!keys.forward && !keys.backward && !keys.left && !keys.right) return;

		const distance = Math.min(delta, 0.04) * 3;
		const forward = camera.getWorldDirection(new Vector3()).setY(0).normalize();
		const right = new Vector3().crossVectors(forward, camera.up).normalize();
		if (keys.forward) camera.position.addScaledVector(forward, distance);
		if (keys.backward) camera.position.addScaledVector(forward, -distance);
		if (keys.right) camera.position.addScaledVector(right, distance);
		if (keys.left) camera.position.addScaledVector(right, -distance);
		camera.position.x = Math.max(-10.2, Math.min(10.2, camera.position.x));
		camera.position.y = 1.65;
		camera.position.z = Math.max(-10.3, Math.min(10.8, camera.position.z));
		invalidate();
	});

	return null;
};

const ShowroomScene = ({ products, room, selectedProduct, rotation, onSelect }) => {
	const sceneProducts = useMemo(() => products.slice(0, 8), [products]);

	return (
		<KeyboardControls map={movementControls}>
			<color attach="background" args={[room === "fashion" ? "#d7c8b1" : "#20262c"]} />
			<fog attach="fog" args={[room === "fashion" ? "#d7c8b1" : "#20262c", 22, 45]} />
			<StoreArchitecture department={room} />
			{room === "fashion" ? (
				<FashionBoutique
					products={sceneProducts}
					selectedProduct={selectedProduct}
					rotation={rotation}
					onSelect={onSelect}
				/>
			) : (
				sceneProducts.map((product, index) => (
					<Fixture
						key={product._id}
						product={product}
						index={index}
						selected={selectedProduct?._id === product._id}
						rotation={rotation}
						onSelect={onSelect}
					/>
				))
			)}
			<Navigation />
		</KeyboardControls>
	);
};

export default ShowroomScene;
