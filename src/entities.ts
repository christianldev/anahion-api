import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, OneToMany, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

@Entity('categories')
@Index(['slug'], { unique: true })
export class Category {
  @PrimaryGeneratedColumn('uuid') id!: string;
  @Column({ length: 100 }) name!: string;
  @Column({ length: 120 }) slug!: string;
  @Column({ type: 'text', default: '' }) description!: string;
  @Column({ type: 'text', nullable: true }) imageUrl!: string | null;
  @Column({ type: 'integer', default: 0 }) sortOrder!: number;
  @Column({ type: 'boolean', default: true }) isActive!: boolean;
  @OneToMany(() => Product, (product) => product.category) products!: Product[];
}

@Entity('products')
@Index(['slug'], { unique: true })
export class Product {
  @PrimaryGeneratedColumn('uuid') id!: string;
  // A nullable union emits `Object` as runtime metadata; SQLite needs the
  // column's storage type declared explicitly.
  @Column({ type: 'varchar', length: 80, nullable: true }) sku!: string | null;
  @Column({ length: 160 }) slug!: string;
  @Column({ length: 160 }) name!: string;
  @Column({ type: 'text', default: '' }) description!: string;
  @Column({ type: 'real', nullable: true }) price!: number | null;
  @Column({ type: 'integer', nullable: true }) stock!: number | null;
  @Column({ type: 'simple-json', default: '[]' }) images!: string[];
  @Column({ type: 'simple-json', default: '{}' }) customization!: Record<string, unknown>;
  @Column({ type: 'boolean', default: true }) isActive!: boolean;
  @Column({ type: 'integer', default: 0 }) sortOrder!: number;
  @Column({ type: 'varchar' }) categoryId!: string;
  @ManyToOne(() => Category, (category) => category.products, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'categoryId' }) category!: Category;
  @CreateDateColumn() createdAt!: Date;
  @UpdateDateColumn() updatedAt!: Date;
}

@Entity('admins')
@Index(['email'], { unique: true })
export class AdminUser {
  @PrimaryGeneratedColumn('uuid') id!: string;
  @Column({ length: 200 }) email!: string;
  @Column({ length: 255 }) passwordHash!: string;
  @Column({ type: 'boolean', default: true }) isActive!: boolean;
  @CreateDateColumn() createdAt!: Date;
}

@Entity('site_content')
export class SiteContent {
  @PrimaryGeneratedColumn('uuid') id!: string;
  @Index('IDX_site_content_key', { unique: true }) @Column({ length: 100 }) key!: string;
  @Column({ type: 'simple-json' }) value!: unknown;
  @UpdateDateColumn() updatedAt!: Date;
}

