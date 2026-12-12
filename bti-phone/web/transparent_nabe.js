import { Jimp, intToRGBA, rgbaToInt } from 'jimp';

const src = '/home/miragepiyo/.gemini/antigravity-ide/brain/1521248e-2596-4fee-bc6a-61633c2037b2/niku_nabe_1783510484183.png';
const targets = [
  '/games/FiveM/txData/Qbox_35614C.base/resources/[ox]/ox_inventory/web/images/niku_nabe.png',
  '/games/FiveM/txData/Qbox_35614C.base/resources/[bti]/bti-phone/web/src/assets/niku_nabe.png'
];

function isWhite(r, g, b) {
  return r > 240 && g > 240 && b > 240;
}

async function removeBackground(inputFile, outputFile) {
  const image = await Jimp.read(inputFile);
  const width = image.bitmap.width;
  const height = image.bitmap.height;
  
  const visited = new Uint8Array(width * height);
  const queue = [];

  for (let x = 0; x < width; x++) {
    queue.push([x, 0]);
    queue.push([x, height - 1]);
    visited[0 * width + x] = 1;
    visited[(height - 1) * width + x] = 1;
  }
  for (let y = 1; y < height - 1; y++) {
    queue.push([0, y]);
    queue.push([width - 1, y]);
    visited[y * width + 0] = 1;
    visited[y * width + (width - 1)] = 1;
  }

  const backgroundPixels = [];

  while (queue.length > 0) {
    const [cx, cy] = queue.shift();
    const color = image.getPixelColor(cx, cy);
    const rgba = intToRGBA(color);

    if (isWhite(rgba.r, rgba.g, rgba.b)) {
      backgroundPixels.push([cx, cy]);

      const neighbors = [
        [cx + 1, cy],
        [cx - 1, cy],
        [cx, cy + 1],
        [cx, cy - 1]
      ];

      for (const [nx, ny] of neighbors) {
        if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
          const idx = ny * width + nx;
          if (!visited[idx]) {
            visited[idx] = 1;
            queue.push([nx, ny]);
          }
        }
      }
    }
  }

  for (const [bx, by] of backgroundPixels) {
    const color = image.getPixelColor(bx, by);
    const rgba = intToRGBA(color);
    const transparentColor = rgbaToInt(rgba.r, rgba.g, rgba.b, 0);
    image.setPixelColor(transparentColor, bx, by);
  }

  image.resize({ w: 100, h: 100 });
  await image.write(outputFile);
  console.log(`Successfully processed niku_nabe and saved to ${outputFile}`);
}

async function main() {
  for (const target of targets) {
    try {
      await removeBackground(src, target);
    } catch (err) {
      console.error(`Failed to process ${target}:`, err);
    }
  }
}

main();
