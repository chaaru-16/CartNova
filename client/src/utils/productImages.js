import crewneckImg from '../assets/crewneck.svg';
import sneakersImg from '../assets/sneakers.svg';
import headphonesImg from '../assets/headphones.svg';
import backpackImg from '../assets/backpack.svg';

const ASSET_MAP = {
  '/assets/crewneck.svg': crewneckImg,
  '/assets/sneakers.svg': sneakersImg,
  '/assets/headphones.svg': headphonesImg,
  '/assets/backpack.svg': backpackImg,
};

export const resolveProductImage = (imagePath, category = '') => {
  if (imagePath && ASSET_MAP[imagePath]) {
    return ASSET_MAP[imagePath];
  }
  if (imagePath && (imagePath.startsWith('http') || imagePath.startsWith('data:'))) {
    return imagePath;
  }
  const cat = category.toLowerCase();
  if (cat.includes('footwear')) return sneakersImg;
  if (cat.includes('electronic')) return headphonesImg;
  if (cat.includes('accessor')) return backpackImg;
  return crewneckImg;
};
