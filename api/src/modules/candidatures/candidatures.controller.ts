import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { CandidaturesService } from './candidatures.service';
import { CreateCandidatureDto } from './dto/create-candidature.dto';
import { UpdateCandidatureDto } from './dto/update-candidature.dto';
import { QueryCandidaturesDto } from './dto/query-candidatures.dto';

@Controller('candidatures')
export class CandidaturesController {
  constructor(private readonly candidaturesService: CandidaturesService) {}

  @Post()
  create(@Body() createCandidatureDto: CreateCandidatureDto) {
    return this.candidaturesService.create(createCandidatureDto);
  }

  @Get()
  findAll(@Query() query: QueryCandidaturesDto) {
    return this.candidaturesService.findAll(query);
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.candidaturesService.findOne(id);
  }

  @Get(':id/historique')
  findHistorique(@Param('id', ParseUUIDPipe) id: string) {
    return this.candidaturesService.findHistorique(id);
  }

  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateCandidatureDto: UpdateCandidatureDto,
  ) {
    return this.candidaturesService.update(id, updateCandidatureDto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.candidaturesService.remove(id);
  }
}
