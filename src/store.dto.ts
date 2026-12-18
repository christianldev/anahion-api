import { Allow, IsArray, IsBoolean, IsEmail, IsInt, IsNumber, IsObject, IsOptional, IsString, Matches, MaxLength, Min, MinLength } from 'class-validator';

export class LoginDto {
  @IsEmail() @MaxLength(200) email!: string;
  @IsString() @MinLength(1) @MaxLength(4096) password!: string;
}
export class CategoryDto {
  @IsString() @MinLength(1) @MaxLength(100) name!: string;
  @IsString() @MinLength(1) @MaxLength(120) @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/) slug!: string;
  @IsOptional() @IsString() @MaxLength(2000) description?: string;
  @IsOptional() @IsString() @MaxLength(500) imageUrl?: string | null;
  @IsOptional() @IsInt() @Min(0) sortOrder?: number;
  @IsOptional() @IsBoolean() isActive?: boolean;
}
export class ProductDto {
  @IsOptional() @IsString() @MaxLength(80) sku?: string | null;
  @IsString() @MinLength(1) @MaxLength(160) @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/) slug!: string;
  @IsString() @MinLength(1) @MaxLength(160) name!: string;
  @IsOptional() @IsString() @MaxLength(5000) description?: string;
  @IsOptional() @IsNumber() @Min(0) price?: number | null;
  @IsOptional() @IsInt() @Min(0) stock?: number | null;
  @IsArray() @IsString({ each: true }) @MaxLength(1000, { each: true }) images!: string[];
  @IsOptional() @IsObject() customization?: Record<string, unknown>;
  @IsOptional() @IsBoolean() isActive?: boolean;
  @IsOptional() @IsInt() @Min(0) sortOrder?: number;
  @IsString() @MinLength(1) categoryId!: string;
}
export class ContentDto { @Allow() value!: unknown; }
