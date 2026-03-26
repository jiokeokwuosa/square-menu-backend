import { IsString, MinLength } from 'class-validator';

export class LocationIdQueryDto {
  @IsString()
  @MinLength(1)
  location_id!: string;
}
