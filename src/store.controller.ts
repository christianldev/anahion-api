import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Put, UploadedFile, UseInterceptors, ParseFilePipe, MaxFileSizeValidator, FileTypeValidator, BadRequestException, ServiceUnavailableException } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Public, CurrentUser, type AuthenticatedUser } from '@nestjs/authentication';
import { Throttle } from '@nestjs/throttler';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { writeFile } from 'node:fs/promises';
import { put } from '@vercel/blob';
import { AuthService, StoreService } from './store.service.js';
import { CategoryDto, ContentDto, LoginDto, ProductDto } from './store.dto.js';

type UploadedImage = { mimetype: string; buffer: Buffer; size: number };

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}
  @Public() @Throttle({ default: { limit: 5, ttl: 60_000 } }) @HttpCode(200) @Post('login')
  login(@Body() body: LoginDto) {
    return this.auth.login(body.email, body.password);
  }
  @Get('me') me(@CurrentUser() user: AuthenticatedUser) { return { email: user['email'], role: 'owner' }; }
}

@ApiTags('admin') @ApiBearerAuth() @Controller('admin')
export class AdminController {
  constructor(private readonly store: StoreService) {}
  @Get('categories') categories() { return this.store.listCategories(true); }
  @Post('categories') createCategory(@Body() body: CategoryDto) { return this.store.saveCategory(body); }
  @Patch('categories/:id') updateCategory(@Param('id') id: string, @Body() body: CategoryDto) { return this.store.saveCategory(body, id); }
  @Delete('categories/:id') deleteCategory(@Param('id') id: string) { return this.store.deleteCategory(id); }
  @Get('products') products() { return this.store.listProducts(true); }
  @Get('products/:id') product(@Param('id') id: string) { return this.store.getProduct(id); }
  @Post('products') createProduct(@Body() body: ProductDto) { return this.store.saveProduct(body); }
  @Patch('products/:id') updateProduct(@Param('id') id: string, @Body() body: ProductDto) { return this.store.saveProduct(body, id); }
  @Delete('products/:id') deleteProduct(@Param('id') id: string) { return this.store.deleteProduct(id); }
  @Get('content') content() { return this.store.listContent(); }
  @Put('content/:key') contentItem(@Param('key') key: string, @Body() body: ContentDto) { return this.store.saveContent(key, body.value); }
  @Post('uploads') @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 8 * 1024 * 1024 }, fileFilter: (_req, file, callback) => callback(null, ['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) }))
  async upload(@UploadedFile(new ParseFilePipe({ validators: [new MaxFileSizeValidator({ maxSize: 8 * 1024 * 1024 }), new FileTypeValidator({ fileType: /^image\/(jpeg|png|webp)$/, overrideMimeType: true })] })) file: UploadedImage) {
    const extension = ({ 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' } as Record<string, string>)[file.mimetype];
    if (!extension) throw new BadRequestException('Formato de imagen no permitido.');
    const filename = `${randomUUID()}${extension}`;
    if (process.env.BLOB_READ_WRITE_TOKEN) {
      const blob = await put(`products/${filename}`, file.buffer, { access: 'public', addRandomSuffix: true, contentType: file.mimetype });
      return { url: blob.url };
    }
    if (process.env.VERCEL) throw new ServiceUnavailableException('Configura un almacenamiento Vercel Blob para subir imágenes.');
    await writeFile(path.resolve(process.cwd(), 'uploads', filename), file.buffer, { flag: 'wx' });
    return { url: `/uploads/${filename}` };
  }
}

@ApiTags('public') @Public() @Controller('public')
export class PublicController {
  constructor(private readonly store: StoreService) {}
  @Get('health') health() { return { status: 'ok', service: 'anahion-api' }; }
  @Get('store') storeData() { return this.store.publicStore(); }
  @Get('products/:slug') product(@Param('slug') slug: string) { return this.store.getProduct(slug).then((product) => product.isActive ? product : Promise.reject(new BadRequestException('Producto no encontrado.'))); }
}
