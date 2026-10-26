import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { Public, Roles } from '../auth/decorators.js';
import {
  AdjustStockDto,
  CreateProductDto,
  ListProductsQueryDto,
  ProductIdParamDto,
  UpdateProductDto,
} from './products.dto.js';
import { ProductsService } from './products.service.js';

@Controller('products')
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  @Public()
  @Get()
  list(@Query() query: ListProductsQueryDto) {
    return this.products.list(query);
  }

  @Public()
  @Get(':id')
  findOne(@Param() params: ProductIdParamDto) {
    return this.products.findOne(params.id);
  }

  @Roles('ADMIN')
  @Post()
  create(@Body() dto: CreateProductDto) {
    return this.products.create(dto);
  }

  @Roles('ADMIN')
  @Patch(':id')
  update(@Body() dto: UpdateProductDto, @Param() params: ProductIdParamDto) {
    return this.products.update(params.id, dto);
  }

  @Roles('ADMIN')
  @Patch(':id/stock')
  changeStock(@Param() params: ProductIdParamDto, @Body() dto: AdjustStockDto) {
    return this.products.changeStock(params.id, dto);
  }

  @Roles('ADMIN')
  @HttpCode(204)
  @Delete(':id')
  delete(@Param() params: ProductIdParamDto) {
    return this.products.remove(params.id);
  }
}
