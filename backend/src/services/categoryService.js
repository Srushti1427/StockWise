import Category from '../models/Category.js';
import Product from '../models/Product.js';
import ApiError from '../utils/ApiError.js';

export const PREDEFINED_CATEGORIES = [
  'Groceries',
  'Dairy Products',
  'Fruits',
  'Vegetables',
  'Beverages',
  'Snacks',
  'Personal Care',
  'Household Items',
  'Medicines',
  'Stationery',
  'Bakery Products',
  'Other',
];

const LEGACY_CATEGORY_MAP = {
  dairy: 'Dairy Products',
  'dairy alternatives': 'Dairy Products',
  'dairy & eggs': 'Dairy Products',
  bakery: 'Bakery Products',
  produce: 'Vegetables',
  pantry: 'Groceries',
};

function toSlug(name) {
  return String(name || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Idempotently seeds all predefined Indian retail categories.
 */
export async function ensureDefaultCategories() {
  for (const name of PREDEFINED_CATEGORIES) {
    const slug = toSlug(name);
    await Category.updateOne(
      { slug },
      { $setOnInsert: { name, slug, isSystem: true, isActive: true } },
      { upsert: true }
    );
  }
}

/**
 * Safely maps legacy category names on existing products to canonical categories
 * without modifying product IDs or breaking relationships.
 */
export async function migrateExistingProductCategories() {
  await ensureDefaultCategories();

  const distinctCategories = await Product.distinct('category');
  for (const rawCat of distinctCategories) {
    if (!rawCat || !rawCat.trim()) continue;
    const trimmed = rawCat.trim();
    const mapped = LEGACY_CATEGORY_MAP[trimmed.toLowerCase()];

    if (mapped && mapped !== trimmed) {
      await Product.updateMany(
        { category: rawCat },
        { $set: { category: mapped } }
      );
    } else if (!PREDEFINED_CATEGORIES.includes(trimmed)) {
      const slug = toSlug(trimmed);
      if (slug) {
        await Category.updateOne(
          { slug },
          { $setOnInsert: { name: trimmed, slug, isSystem: false, isActive: true } },
          { upsert: true }
        );
      }
    }
  }
}

/**
 * Lists all active categories, keeping 'Other' at the end.
 */
export async function listCategories() {
  await ensureDefaultCategories();
  const categories = await Category.find({ isActive: true }).lean();
  return categories.sort((a, b) => {
    if (a.name === 'Other') return 1;
    if (b.name === 'Other') return -1;
    return a.name.localeCompare(b.name);
  });
}

/**
 * Creates a new custom category for authorized managers.
 */
export async function createCategory(payload) {
  const name = String(payload.name || '').trim();
  if (name.length < 2 || name.length > 80) {
    throw new ApiError(400, 'Category name must be between 2 and 80 characters');
  }

  const slug = toSlug(name);
  if (!slug) {
    throw new ApiError(400, 'Category name must contain valid characters');
  }

  const existing = await Category.findOne({ slug });
  if (existing) {
    throw new ApiError(409, `Category "${existing.name}" already exists`);
  }

  const category = await Category.create({
    name,
    slug,
    isSystem: false,
    isActive: true,
  });

  return category.toJSON();
}

