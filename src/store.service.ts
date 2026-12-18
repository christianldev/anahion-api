import { Injectable, OnApplicationBootstrap, NotFoundException, ConflictException, BadRequestException, UnauthorizedException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { AuthenticationRegistry, JwtBearerProvider, PasswordHasher, TokenService, type JwtClaims } from '@nestjs/authentication';
import { Repository } from 'typeorm';
import { Category, Product, AdminUser, SiteContent } from './entities.js';
import { readdir, mkdir } from 'node:fs/promises';
import path from 'node:path';

@Injectable()
export class AdminJwtProvider extends JwtBearerProvider<AdminUser> {
  constructor(@InjectRepository(AdminUser) private readonly admins: Repository<AdminUser>, registry: AuthenticationRegistry) {
    super();
    registry.registerProvider(this);
  }
  protected validate({ sub }: JwtClaims) {
    return sub ? this.admins.findOne({ where: { id: sub, isActive: true } }) : null;
  }
}

@Injectable()
export class AuthService {
  constructor(@InjectRepository(AdminUser) private readonly admins: Repository<AdminUser>, private readonly passwords: PasswordHasher, private readonly tokens: TokenService) {}
  async login(email: string, password: string) {
    const admin = await this.admins.findOne({ where: { email: email.trim().toLowerCase(), isActive: true } });
    const valid = await this.passwords.verify(password, admin?.passwordHash);
    if (!admin || !valid) throw new UnauthorizedException('Correo o contraseña incorrectos.');
    const { accessToken } = await this.tokens.issue(admin.id, { claims: { email: admin.email, role: 'owner' }, method: 'password' });
    return { accessToken, user: { email: admin.email, role: 'owner' } };
  }
}

@Injectable()
export class StoreService {
  constructor(
    @InjectRepository(Category) private readonly categories: Repository<Category>,
    @InjectRepository(Product) private readonly products: Repository<Product>,
    @InjectRepository(SiteContent) private readonly content: Repository<SiteContent>,
  ) {}
  listCategories(all = false) { return this.categories.find({ where: all ? {} : { isActive: true }, order: { sortOrder: 'ASC', name: 'ASC' }, relations: { products: true } }).then((rows) => rows.map(({ products, ...row }) => ({ ...row, productCount: products.length }))); }
  async saveCategory(body: Partial<Category>, id?: string) {
    const row = id ? await this.categories.findOneBy({ id }) : this.categories.create();
    if (!row) throw new NotFoundException('Categoría no encontrada.');
    Object.assign(row, pick(body, ['name', 'slug', 'description', 'imageUrl', 'sortOrder', 'isActive']));
    return this.categories.save(row);
  }
  async deleteCategory(id: string) {
    const row = await this.categories.findOneBy({ id });
    if (!row) throw new NotFoundException('Categoría no encontrada.');
    if (await this.products.countBy({ categoryId: id })) throw new ConflictException('Mueve o elimina sus productos antes de borrar esta categoría.');
    await this.categories.remove(row); return { ok: true };
  }
  listProducts(all = false) { return this.products.find({ where: all ? {} : { isActive: true }, relations: { category: true }, order: { sortOrder: 'ASC', createdAt: 'DESC' } }); }
  async getProduct(id: string) { const row = await this.products.findOne({ where: [{ id }, { slug: id }], relations: { category: true } }); if (!row) throw new NotFoundException('Producto no encontrado.'); return row; }
  async saveProduct(body: Partial<Product>, id?: string) {
    if (!body.categoryId || !(await this.categories.exists({ where: { id: body.categoryId } }))) throw new BadRequestException('Selecciona una categoría válida.');
    const row = id ? await this.products.findOneBy({ id }) : this.products.create();
    if (!row) throw new NotFoundException('Producto no encontrado.');
    Object.assign(row, pick(body, ['sku', 'slug', 'name', 'description', 'price', 'stock', 'images', 'customization', 'isActive', 'sortOrder', 'categoryId']));
    try { return await this.products.save(row); } catch (error) { if ((error as { code?: string }).code === '23505' || String(error).toLowerCase().includes('unique')) throw new ConflictException('Ya existe un producto con ese slug.'); throw error; }
  }
  async deleteProduct(id: string) { const row = await this.products.findOneBy({ id }); if (!row) throw new NotFoundException('Producto no encontrado.'); await this.products.remove(row); return { ok: true }; }
  async listContent() { return this.content.find({ order: { key: 'ASC' } }); }
  async saveContent(key: string, value: unknown) { let row = await this.content.findOneBy({ key }); if (!row) row = this.content.create({ key }); row.value = value; return this.content.save(row); }
  async publicStore() {
    const [categories, products, rows] = await Promise.all([this.categories.find({ where: { isActive: true }, order: { sortOrder: 'ASC' } }), this.products.find({ where: { isActive: true }, relations: { category: true }, order: { sortOrder: 'ASC' } }), this.content.find()]);
    return { categories, products, content: Object.fromEntries(rows.map(({ key, value }) => [key, value])) };
  }
}

@Injectable()
export class AdminSeeder implements OnApplicationBootstrap {
  constructor(@InjectRepository(AdminUser) private readonly admins: Repository<AdminUser>, @InjectRepository(Category) private readonly categories: Repository<Category>, @InjectRepository(Product) private readonly products: Repository<Product>, @InjectRepository(SiteContent) private readonly content: Repository<SiteContent>, private readonly passwords: PasswordHasher) {}
  async onApplicationBootstrap() {
    const email = process.env.ADMIN_EMAIL?.trim().toLowerCase(); const password = process.env.ADMIN_PASSWORD;
    if ((!email && password) || (email && !password)) throw new Error('Configura ADMIN_EMAIL y ADMIN_PASSWORD juntos en anahion-api/.env.');
    if (email && password && password.length < 12) throw new Error('ADMIN_PASSWORD debe tener al menos 12 caracteres.');
    if (email && password && !(await this.admins.exists({ where: { email } }))) {
      await this.admins.createQueryBuilder().insert().values({
        email,
        passwordHash: await this.passwords.hash(password),
        isActive: true,
      }).orIgnore().execute();
    }
    const defaults = [
      ['carteras', 'Carteras tejidas', 'Carteras hechas a mano, con texturas y colores que convierten cada pieza en algo especial.'],
      ['cartucheras', 'Cartucheras', 'Piezas personalizadas para organizar tus esenciales o hacer un regalo con un diseño propio.'],
      ['cosmetiquera', 'Cosmetiqueras', 'Un espacio práctico para tus productos favoritos, con diseños personalizados.'],
      ['totebags', 'Tote bags personalizadas', 'Bolsos de lona con frases, ilustraciones y diseños para regalar o llevar todos los días.'],
    ] as const;
    for (const [slug, name, description] of defaults) {
      if (await this.categories.exists({ where: { slug } })) continue;
      await this.categories.createQueryBuilder().insert().values({
        slug,
        name,
        description,
        sortOrder: defaults.findIndex((item) => item[0] === slug),
        isActive: true,
      }).orIgnore().execute();
    }
    const texts = { announcementText: 'Colección exclusiva hecha a mano · Envíos a todo Ecuador · Pedidos por WhatsApp', heroTitle: 'Bolsos Tejidos a Mano', heroSubtitle: 'desde el taller con amor, textura y devoción artesanal', aboutTitle: 'Materiales nobles y cuidadosa confección manual', aboutText: 'En un mundo dominado por la aceleración y la producción en masa, ANAHION propone una pausa consciente. Cada bolso se confecciona a mano en Guayaquil con cordones de algodón peinado seleccionados.', contactTitle: '¿Deseas encargar un bolso para un regalo o evento especial?', contactDescription: 'Escríbenos para coordinar colores, fecha de entrega y el bordado de tus iniciales.' };
    for (const [key, value] of Object.entries(texts)) {
      if (await this.content.exists({ where: { key } })) continue;
      await this.content.createQueryBuilder().insert().values({ key, value }).orIgnore().execute();
    }
    if (await this.products.count()) return;
    const webPublic = path.resolve(process.cwd(), '../anahion-web/public');
    if (!process.env.VERCEL && !process.env.BLOB_READ_WRITE_TOKEN) await mkdir(path.resolve(process.cwd(), 'uploads'), { recursive: true });
    for (const [slug, name] of defaults) {
      const category = await this.categories.findOneBy({ slug }); if (!category) continue;
      let files: string[] = []; try { files = await readdir(path.join(webPublic, slug)); } catch { continue; }
      const images = files.filter((file) => /\.(jpe?g|png|webp|avif)$/i.test(file)).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
      const productLabel = ({ carteras: 'Cartera', cartucheras: 'Cartuchera', cosmetiquera: 'Cosmetiquera', totebags: 'Tote bag' } as Record<string, string>)[slug] ?? name;
      for (const [index, file] of images.entries()) {
        const title = file.replace(/\.[^.]+$/, '').replace(new RegExp(`^${slug}[_ -]*`, 'i'), '').replace(/[_-]+/g, ' ').trim();
        const productSlug = `${slug}-${file.replace(/\.[^.]+$/, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
        if (await this.products.exists({ where: { slug: productSlug } })) continue;
        await this.products.createQueryBuilder().insert().values({ name: `${productLabel} ${title}`.trim(), slug: productSlug, description: '', images: [`/${slug}/${encodeURIComponent(file)}`], categoryId: category.id, isActive: true, sortOrder: index, price: null, stock: null, customization: {} }).orIgnore().execute();
      }
    }
  }
}

function pick<T extends object>(source: Partial<T>, keys: (keyof T)[]) { return Object.fromEntries(keys.filter((key) => source[key] !== undefined).map((key) => [key, source[key]])) as Partial<T>; }

