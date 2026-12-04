/**
 * Tabla de alimentos de ALM Nutrition (va dentro de la app: no gasta lecturas de Firestore).
 *
 * Valores por 100 g de parte comestible, tal cual en la base de datos del Departamento de Agricultura de EE. UU.
 * (USDA National Nutrient Database for Standard Reference, Release 28, de dominio público). `source` lleva el número
 * NDB de cada alimento para poder comprobarlo. Los hidratos son totales (incluyen la fibra), como en la fuente.
 *
 * Alérgenos: los 14 de declaración obligatoria en la UE que contiene el alimento en sí. Los productos envasados
 * (`packaged`) cambian según la marca: hay que leer siempre la etiqueta, también por posibles trazas.
 *
 * Para ampliarla, añade filas copiando los valores de la misma fuente e indicando su número NDB.
 */

export type FoodCategory =
  | 'meat'
  | 'fish'
  | 'eggs_dairy'
  | 'grains'
  | 'legumes'
  | 'vegetables'
  | 'fruit'
  | 'nuts'
  | 'fats'
  | 'pantry'
  | 'drinks'
  | 'supplements'

/** Etiquetas para filtrar por dieta e intolerancias. */
export type FoodTag =
  | 'meat'
  | 'redmeat'
  | 'poultry'
  | 'pork'
  | 'processed'
  | 'fish'
  | 'oily_fish'
  | 'white_fish'
  | 'shellfish'
  | 'egg'
  | 'dairy'
  | 'lactose'
  | 'gluten'
  | 'honey'
  | 'packaged'

export interface Food {
  id: string
  name: string
  category: FoodCategory
  /** Por 100 g. */
  kcal: number
  protein: number
  carbs: number
  fat: number
  fiber: number
  allergens: string[]
  tags: FoodTag[]
  /** Ración casera habitual, para mostrar «2 huevos» en vez de «100 g». */
  unit: { label: string; grams: number } | null
  source: string
}

export const FOOD_CATEGORY_LABELS: Record<FoodCategory, string> = {
  meat: 'Carne',
  fish: 'Pescado y marisco',
  eggs_dairy: 'Huevos y lácteos',
  grains: 'Cereales, pan y pasta',
  legumes: 'Legumbres y soja',
  vegetables: 'Verduras y hortalizas',
  fruit: 'Fruta',
  nuts: 'Frutos secos y semillas',
  fats: 'Aceites y grasas',
  pantry: 'Despensa',
  drinks: 'Bebidas',
  supplements: 'Suplementos',
}

export const FOODS: Food[] = [
  { id: 'pechuga_pollo', name: 'Pechuga de pollo (en crudo)', category: 'meat', kcal: 120, protein: 22.5, carbs: 0.0, fat: 2.6, fiber: 0.0, allergens: [], tags: ['meat', 'poultry'], unit: null, source: 'USDA SR28 05062' },
  { id: 'contramuslo_pollo', name: 'Contramuslo de pollo sin piel (en crudo)', category: 'meat', kcal: 121, protein: 19.7, carbs: 0.0, fat: 4.1, fiber: 0.0, allergens: [], tags: ['meat', 'poultry'], unit: null, source: 'USDA SR28 05096' },
  { id: 'muslo_pollo', name: 'Muslo de pollo sin piel (en crudo)', category: 'meat', kcal: 116, protein: 19.4, carbs: 0.0, fat: 3.7, fiber: 0.0, allergens: [], tags: ['meat', 'poultry'], unit: null, source: 'USDA SR28 05071' },
  { id: 'pechuga_pavo', name: 'Pechuga de pavo (en crudo)', category: 'meat', kcal: 114, protein: 23.3, carbs: 0.0, fat: 2.3, fiber: 0.0, allergens: [], tags: ['meat', 'poultry'], unit: null, source: 'USDA SR28 05710' },
  { id: 'fiambre_pavo', name: 'Fiambre de pavo extra magro', category: 'meat', kcal: 124, protein: 19.6, carbs: 2.9, fat: 3.8, fiber: 0.0, allergens: [], tags: ['meat', 'poultry', 'processed', 'packaged'], unit: { label: 'loncha', grams: 15 }, source: 'USDA SR28 42128' },
  { id: 'pollo_asado_fiambre', name: 'Fiambre de pechuga de pollo asada', category: 'meat', kcal: 79, protein: 16.8, carbs: 2.2, fat: 0.4, fiber: 0.0, allergens: [], tags: ['meat', 'poultry', 'processed', 'packaged'], unit: { label: 'loncha', grams: 15 }, source: 'USDA SR28 07933' },
  { id: 'ternera_picada_90', name: 'Carne picada de ternera 90 % magra (en crudo)', category: 'meat', kcal: 176, protein: 20.0, carbs: 0.0, fat: 10.0, fiber: 0.0, allergens: [], tags: ['meat', 'redmeat'], unit: null, source: 'USDA SR28 23562' },
  { id: 'ternera_picada_95', name: 'Carne picada de ternera 95 % magra (en crudo)', category: 'meat', kcal: 137, protein: 21.4, carbs: 0.0, fat: 5.0, fiber: 0.0, allergens: [], tags: ['meat', 'redmeat'], unit: null, source: 'USDA SR28 23557' },
  { id: 'solomillo_ternera', name: 'Solomillo de ternera, solo magro (en crudo)', category: 'meat', kcal: 153, protein: 22.1, carbs: 0.0, fat: 6.5, fiber: 0.0, allergens: [], tags: ['meat', 'redmeat'], unit: null, source: 'USDA SR28 23601' },
  { id: 'redondo_ternera', name: 'Redondo de ternera sin grasa (en crudo)', category: 'meat', kcal: 124, protein: 23.3, carbs: 0.0, fat: 3.4, fiber: 0.0, allergens: [], tags: ['meat', 'redmeat'], unit: null, source: 'USDA SR28 23330' },
  { id: 'cecina', name: 'Cecina de vacuno', category: 'meat', kcal: 153, protein: 31.1, carbs: 2.8, fat: 1.9, fiber: 0.0, allergens: [], tags: ['meat', 'redmeat', 'processed', 'packaged'], unit: { label: 'loncha', grams: 10 }, source: 'USDA SR28 13350' },
  { id: 'solomillo_cerdo', name: 'Solomillo de cerdo, solo magro (en crudo)', category: 'meat', kcal: 109, protein: 20.9, carbs: 0.0, fat: 2.2, fiber: 0.0, allergens: [], tags: ['meat', 'pork', 'redmeat'], unit: null, source: 'USDA SR28 10060' },
  { id: 'lomo_cerdo', name: 'Lomo de cerdo en chuletas, solo magro (en crudo)', category: 'meat', kcal: 123, protein: 23.8, carbs: 0.0, fat: 3.1, fiber: 0.0, allergens: [], tags: ['meat', 'pork', 'redmeat'], unit: null, source: 'USDA SR28 10094' },
  { id: 'jamon_cocido', name: 'Jamón cocido', category: 'meat', kcal: 162, protein: 18.3, carbs: 2.3, fat: 8.4, fiber: 0.0, allergens: [], tags: ['meat', 'pork', 'processed', 'packaged'], unit: { label: 'loncha', grams: 20 }, source: 'USDA SR28 10182' },
  { id: 'pierna_cordero', name: 'Pierna de cordero, solo magro (en crudo)', category: 'meat', kcal: 126, protein: 21.1, carbs: 0.0, fat: 4.6, fiber: 0.0, allergens: [], tags: ['meat', 'redmeat'], unit: null, source: 'USDA SR28 17074' },
  { id: 'conejo', name: 'Conejo (en crudo)', category: 'meat', kcal: 136, protein: 20.1, carbs: 0.0, fat: 5.5, fiber: 0.0, allergens: [], tags: ['meat'], unit: null, source: 'USDA SR28 17177' },
  { id: 'salchicha_pavo', name: 'Salchicha de pavo ahumada', category: 'meat', kcal: 158, protein: 15.1, carbs: 4.7, fat: 8.8, fiber: 0.3, allergens: [], tags: ['meat', 'poultry', 'processed', 'packaged'], unit: { label: 'unidad', grams: 45 }, source: 'USDA SR28 07929' },
  { id: 'salmon', name: 'Salmón de piscifactoría (en crudo)', category: 'fish', kcal: 208, protein: 20.4, carbs: 0.0, fat: 13.4, fiber: 0.0, allergens: ['fish'], tags: ['fish', 'oily_fish'], unit: null, source: 'USDA SR28 15236' },
  { id: 'salmon_ahumado', name: 'Salmón ahumado', category: 'fish', kcal: 117, protein: 18.3, carbs: 0.0, fat: 4.3, fiber: 0.0, allergens: ['fish'], tags: ['fish', 'oily_fish', 'processed', 'packaged'], unit: { label: 'loncha', grams: 20 }, source: 'USDA SR28 15077' },
  { id: 'salmon_lata', name: 'Salmón en lata, escurrido', category: 'fish', kcal: 138, protein: 23.1, carbs: 0.0, fat: 5.0, fiber: 0.0, allergens: ['fish'], tags: ['fish', 'oily_fish'], unit: null, source: 'USDA SR28 15260' },
  { id: 'atun_natural', name: 'Atún al natural en lata, escurrido', category: 'fish', kcal: 86, protein: 19.4, carbs: 0.0, fat: 1.0, fiber: 0.0, allergens: ['fish'], tags: ['fish'], unit: { label: 'lata', grams: 56 }, source: 'USDA SR28 15121' },
  { id: 'atun_aceite', name: 'Atún en aceite en lata, escurrido', category: 'fish', kcal: 198, protein: 29.1, carbs: 0.0, fat: 8.2, fiber: 0.0, allergens: ['fish'], tags: ['fish'], unit: { label: 'lata', grams: 56 }, source: 'USDA SR28 15119' },
  { id: 'atun_fresco', name: 'Atún fresco (en crudo)', category: 'fish', kcal: 109, protein: 24.4, carbs: 0.0, fat: 0.5, fiber: 0.0, allergens: ['fish'], tags: ['fish', 'oily_fish'], unit: null, source: 'USDA SR28 15127' },
  { id: 'bacalao', name: 'Bacalao fresco (en crudo)', category: 'fish', kcal: 82, protein: 17.8, carbs: 0.0, fat: 0.7, fiber: 0.0, allergens: ['fish'], tags: ['fish', 'white_fish'], unit: null, source: 'USDA SR28 15015' },
  { id: 'merluza', name: 'Merluza o pescadilla (en crudo)', category: 'fish', kcal: 90, protein: 18.3, carbs: 0.0, fat: 1.3, fiber: 0.0, allergens: ['fish'], tags: ['fish', 'white_fish'], unit: null, source: 'USDA SR28 15132' },
  { id: 'eglefino', name: 'Eglefino (en crudo)', category: 'fish', kcal: 74, protein: 16.3, carbs: 0.0, fat: 0.5, fiber: 0.0, allergens: ['fish'], tags: ['fish', 'white_fish'], unit: null, source: 'USDA SR28 15033' },
  { id: 'lubina', name: 'Lubina (en crudo)', category: 'fish', kcal: 97, protein: 18.4, carbs: 0.0, fat: 2.0, fiber: 0.0, allergens: ['fish'], tags: ['fish', 'white_fish'], unit: null, source: 'USDA SR28 15091' },
  { id: 'lenguado', name: 'Lenguado o gallo (en crudo)', category: 'fish', kcal: 70, protein: 12.4, carbs: 0.0, fat: 1.9, fiber: 0.0, allergens: ['fish'], tags: ['fish', 'white_fish'], unit: null, source: 'USDA SR28 15028' },
  { id: 'trucha', name: 'Trucha (en crudo)', category: 'fish', kcal: 141, protein: 19.9, carbs: 0.0, fat: 6.2, fiber: 0.0, allergens: ['fish'], tags: ['fish', 'oily_fish'], unit: null, source: 'USDA SR28 15240' },
  { id: 'caballa', name: 'Caballa (en crudo)', category: 'fish', kcal: 205, protein: 18.6, carbs: 0.0, fat: 13.9, fiber: 0.0, allergens: ['fish'], tags: ['fish', 'oily_fish'], unit: null, source: 'USDA SR28 15046' },
  { id: 'boquerones', name: 'Boquerones o anchoas frescas (en crudo)', category: 'fish', kcal: 131, protein: 20.4, carbs: 0.0, fat: 4.8, fiber: 0.0, allergens: ['fish'], tags: ['fish', 'oily_fish'], unit: null, source: 'USDA SR28 15001' },
  { id: 'sardinas_lata', name: 'Sardinas en aceite en lata, escurridas', category: 'fish', kcal: 208, protein: 24.6, carbs: 0.0, fat: 11.4, fiber: 0.0, allergens: ['fish'], tags: ['fish', 'oily_fish'], unit: { label: 'lata', grams: 85 }, source: 'USDA SR28 15088' },
  { id: 'gambas', name: 'Gambas o langostinos (en crudo)', category: 'fish', kcal: 85, protein: 20.1, carbs: 0.0, fat: 0.5, fiber: 0, allergens: ['crustaceans'], tags: ['shellfish'], unit: null, source: 'USDA SR28 15270' },
  { id: 'mejillones', name: 'Mejillones (en crudo)', category: 'fish', kcal: 86, protein: 11.9, carbs: 3.7, fat: 2.2, fiber: 0.0, allergens: ['molluscs'], tags: ['shellfish'], unit: null, source: 'USDA SR28 15164' },
  { id: 'calamar', name: 'Calamar (en crudo)', category: 'fish', kcal: 92, protein: 15.6, carbs: 3.1, fat: 1.4, fiber: 0.0, allergens: ['molluscs'], tags: ['shellfish'], unit: null, source: 'USDA SR28 15175' },
  { id: 'pulpo', name: 'Pulpo (en crudo)', category: 'fish', kcal: 82, protein: 14.9, carbs: 2.2, fat: 1.0, fiber: 0.0, allergens: ['molluscs'], tags: ['shellfish'], unit: null, source: 'USDA SR28 15166' },
  { id: 'huevo', name: 'Huevo', category: 'eggs_dairy', kcal: 143, protein: 12.6, carbs: 0.7, fat: 9.5, fiber: 0.0, allergens: ['egg'], tags: ['egg'], unit: { label: 'huevo', grams: 50 }, source: 'USDA SR28 01123' },
  { id: 'huevo_cocido', name: 'Huevo cocido', category: 'eggs_dairy', kcal: 155, protein: 12.6, carbs: 1.1, fat: 10.6, fiber: 0.0, allergens: ['egg'], tags: ['egg'], unit: { label: 'huevo', grams: 50 }, source: 'USDA SR28 01129' },
  { id: 'clara_huevo', name: 'Clara de huevo', category: 'eggs_dairy', kcal: 52, protein: 10.9, carbs: 0.7, fat: 0.2, fiber: 0.0, allergens: ['egg'], tags: ['egg'], unit: { label: 'clara', grams: 33 }, source: 'USDA SR28 01124' },
  { id: 'leche_entera', name: 'Leche entera', category: 'eggs_dairy', kcal: 61, protein: 3.1, carbs: 4.8, fat: 3.2, fiber: 0.0, allergens: ['milk'], tags: ['dairy', 'lactose'], unit: { label: 'vaso', grams: 250 }, source: 'USDA SR28 01077' },
  { id: 'leche_semi', name: 'Leche semidesnatada', category: 'eggs_dairy', kcal: 50, protein: 3.3, carbs: 4.8, fat: 2.0, fiber: 0.0, allergens: ['milk'], tags: ['dairy', 'lactose'], unit: { label: 'vaso', grams: 250 }, source: 'USDA SR28 01079' },
  { id: 'leche_desnatada', name: 'Leche desnatada', category: 'eggs_dairy', kcal: 34, protein: 3.4, carbs: 5.0, fat: 0.1, fiber: 0.0, allergens: ['milk'], tags: ['dairy', 'lactose'], unit: { label: 'vaso', grams: 250 }, source: 'USDA SR28 01085' },
  { id: 'yogur_natural', name: 'Yogur natural', category: 'eggs_dairy', kcal: 61, protein: 3.5, carbs: 4.7, fat: 3.2, fiber: 0.0, allergens: ['milk'], tags: ['dairy', 'lactose'], unit: { label: 'yogur', grams: 125 }, source: 'USDA SR28 01116' },
  { id: 'yogur_griego_0', name: 'Yogur griego natural 0 %', category: 'eggs_dairy', kcal: 59, protein: 10.2, carbs: 3.6, fat: 0.4, fiber: 0.0, allergens: ['milk'], tags: ['dairy', 'lactose'], unit: { label: 'yogur', grams: 125 }, source: 'USDA SR28 01256' },
  { id: 'yogur_griego', name: 'Yogur griego natural', category: 'eggs_dairy', kcal: 97, protein: 9.0, carbs: 4.0, fat: 5.0, fiber: 0.0, allergens: ['milk'], tags: ['dairy', 'lactose'], unit: { label: 'yogur', grams: 125 }, source: 'USDA SR28 01293' },
  { id: 'queso_cottage', name: 'Queso cottage 1 %', category: 'eggs_dairy', kcal: 72, protein: 12.4, carbs: 2.7, fat: 1.0, fiber: 0.0, allergens: ['milk'], tags: ['dairy', 'lactose'], unit: null, source: 'USDA SR28 01016' },
  { id: 'queso_fresco', name: 'Queso fresco', category: 'eggs_dairy', kcal: 299, protein: 18.1, carbs: 3.0, fat: 23.8, fiber: 0.0, allergens: ['milk'], tags: ['dairy', 'lactose'], unit: null, source: 'USDA SR28 01228' },
  { id: 'requeson', name: 'Requesón o ricotta semidesnatada', category: 'eggs_dairy', kcal: 138, protein: 11.4, carbs: 5.1, fat: 7.9, fiber: 0.0, allergens: ['milk'], tags: ['dairy', 'lactose'], unit: null, source: 'USDA SR28 01037' },
  { id: 'mozzarella', name: 'Mozzarella semidesnatada', category: 'eggs_dairy', kcal: 254, protein: 24.3, carbs: 2.8, fat: 15.9, fiber: 0.0, allergens: ['milk'], tags: ['dairy', 'lactose'], unit: null, source: 'USDA SR28 01028' },
  { id: 'queso_feta', name: 'Queso feta', category: 'eggs_dairy', kcal: 264, protein: 14.2, carbs: 4.1, fat: 21.3, fiber: 0.0, allergens: ['milk'], tags: ['dairy', 'lactose'], unit: null, source: 'USDA SR28 01019' },
  { id: 'queso_cabra', name: 'Queso de cabra tierno', category: 'eggs_dairy', kcal: 264, protein: 18.5, carbs: 0.0, fat: 21.1, fiber: 0.0, allergens: ['milk'], tags: ['dairy', 'lactose'], unit: null, source: 'USDA SR28 01159' },
  { id: 'queso_curado', name: 'Queso curado (tipo cheddar)', category: 'eggs_dairy', kcal: 404, protein: 22.9, carbs: 3.1, fat: 33.3, fiber: 0.0, allergens: ['milk'], tags: ['dairy'], unit: { label: 'loncha', grams: 20 }, source: 'USDA SR28 01009' },
  { id: 'parmesano', name: 'Parmesano rallado', category: 'eggs_dairy', kcal: 420, protein: 28.4, carbs: 13.9, fat: 27.8, fiber: 0.0, allergens: ['milk'], tags: ['dairy'], unit: { label: 'cucharada', grams: 5 }, source: 'USDA SR28 01032' },
  { id: 'mantequilla', name: 'Mantequilla sin sal', category: 'fats', kcal: 717, protein: 0.8, carbs: 0.1, fat: 81.1, fiber: 0.0, allergens: ['milk'], tags: ['dairy'], unit: { label: 'cucharadita', grams: 5 }, source: 'USDA SR28 01145' },
  { id: 'nata', name: 'Nata para cocinar', category: 'eggs_dairy', kcal: 292, protein: 2.2, carbs: 3.0, fat: 30.9, fiber: 0.0, allergens: ['milk'], tags: ['dairy', 'lactose'], unit: null, source: 'USDA SR28 01052' },
  { id: 'proteina_whey', name: 'Proteína de suero (whey) en polvo', category: 'supplements', kcal: 352, protein: 78.1, carbs: 6.2, fat: 1.6, fiber: 3.1, allergens: ['milk'], tags: ['dairy', 'packaged'], unit: { label: 'cacito', grams: 30 }, source: 'USDA SR28 14066' },
  { id: 'bebida_soja', name: 'Bebida de soja sin azúcar', category: 'drinks', kcal: 54, protein: 3.3, carbs: 6.3, fat: 1.8, fiber: 0.6, allergens: ['soy'], tags: ['packaged'], unit: { label: 'vaso', grams: 250 }, source: 'USDA SR28 16120' },
  { id: 'bebida_almendra', name: 'Bebida de almendra sin azúcar', category: 'drinks', kcal: 15, protein: 0.6, carbs: 0.6, fat: 1.1, fiber: 0.0, allergens: ['nuts'], tags: ['packaged'], unit: { label: 'vaso', grams: 250 }, source: 'USDA SR28 14091' },
  { id: 'tofu', name: 'Tofu firme', category: 'legumes', kcal: 144, protein: 17.3, carbs: 2.8, fat: 8.7, fiber: 2.3, allergens: ['soy'], tags: [], unit: null, source: 'USDA SR28 16426' },
  { id: 'tempeh', name: 'Tempeh', category: 'legumes', kcal: 192, protein: 20.3, carbs: 7.6, fat: 10.8, fiber: 0, allergens: ['soy'], tags: [], unit: null, source: 'USDA SR28 16114' },
  { id: 'arroz_blanco', name: 'Arroz blanco (en crudo)', category: 'grains', kcal: 365, protein: 7.1, carbs: 80.0, fat: 0.7, fiber: 1.3, allergens: [], tags: [], unit: null, source: 'USDA SR28 20044' },
  { id: 'arroz_integral', name: 'Arroz integral (en crudo)', category: 'grains', kcal: 367, protein: 7.5, carbs: 76.2, fat: 3.2, fiber: 3.6, allergens: [], tags: [], unit: null, source: 'USDA SR28 20036' },
  { id: 'arroz_cocido', name: 'Arroz blanco cocido', category: 'grains', kcal: 130, protein: 2.7, carbs: 28.2, fat: 0.3, fiber: 0.4, allergens: [], tags: [], unit: null, source: 'USDA SR28 20045' },
  { id: 'pasta', name: 'Pasta de trigo (en crudo)', category: 'grains', kcal: 371, protein: 13.0, carbs: 74.7, fat: 1.5, fiber: 3.2, allergens: ['gluten'], tags: ['gluten'], unit: null, source: 'USDA SR28 20120' },
  { id: 'pasta_integral', name: 'Pasta integral (en crudo)', category: 'grains', kcal: 352, protein: 13.9, carbs: 73.4, fat: 2.9, fiber: 9.2, allergens: ['gluten'], tags: ['gluten'], unit: null, source: 'USDA SR28 20124' },
  { id: 'pasta_cocida', name: 'Pasta cocida', category: 'grains', kcal: 158, protein: 5.8, carbs: 30.9, fat: 0.9, fiber: 1.8, allergens: ['gluten'], tags: ['gluten'], unit: null, source: 'USDA SR28 20121' },
  { id: 'fideos_arroz', name: 'Fideos de arroz (en crudo)', category: 'grains', kcal: 364, protein: 6.0, carbs: 80.2, fat: 0.6, fiber: 1.6, allergens: [], tags: [], unit: null, source: 'USDA SR28 20133' },
  { id: 'fideos_huevo', name: 'Fideos al huevo (en crudo)', category: 'grains', kcal: 384, protein: 14.2, carbs: 71.3, fat: 4.4, fiber: 3.3, allergens: ['gluten', 'egg'], tags: ['gluten', 'egg'], unit: null, source: 'USDA SR28 20109' },
  { id: 'copos_avena', name: 'Copos de avena', category: 'grains', kcal: 379, protein: 13.2, carbs: 67.7, fat: 6.5, fiber: 10.1, allergens: ['gluten'], tags: ['gluten'], unit: null, source: 'USDA SR28 08120' },
  { id: 'quinoa', name: 'Quinoa (en crudo)', category: 'grains', kcal: 368, protein: 14.1, carbs: 64.2, fat: 6.1, fiber: 7.0, allergens: [], tags: [], unit: null, source: 'USDA SR28 20035' },
  { id: 'cuscus', name: 'Cuscús (en crudo)', category: 'grains', kcal: 376, protein: 12.8, carbs: 77.4, fat: 0.6, fiber: 5.0, allergens: ['gluten'], tags: ['gluten'], unit: null, source: 'USDA SR28 20028' },
  { id: 'bulgur', name: 'Bulgur (en crudo)', category: 'grains', kcal: 342, protein: 12.3, carbs: 75.9, fat: 1.3, fiber: 12.5, allergens: ['gluten'], tags: ['gluten'], unit: null, source: 'USDA SR28 20012' },
  { id: 'trigo_sarraceno', name: 'Trigo sarraceno (en crudo)', category: 'grains', kcal: 346, protein: 11.7, carbs: 75.0, fat: 2.7, fiber: 10.3, allergens: [], tags: [], unit: null, source: 'USDA SR28 20009' },
  { id: 'mijo', name: 'Mijo (en crudo)', category: 'grains', kcal: 378, protein: 11.0, carbs: 72.8, fat: 4.2, fiber: 8.5, allergens: [], tags: [], unit: null, source: 'USDA SR28 20031' },
  { id: 'cebada', name: 'Cebada perlada (en crudo)', category: 'grains', kcal: 352, protein: 9.9, carbs: 77.7, fat: 1.2, fiber: 15.6, allergens: ['gluten'], tags: ['gluten'], unit: null, source: 'USDA SR28 20005' },
  { id: 'harina_trigo', name: 'Harina de trigo', category: 'pantry', kcal: 364, protein: 10.3, carbs: 76.3, fat: 1.0, fiber: 2.7, allergens: ['gluten'], tags: ['gluten'], unit: null, source: 'USDA SR28 20081' },
  { id: 'harina_integral', name: 'Harina integral de trigo', category: 'pantry', kcal: 340, protein: 13.2, carbs: 72.0, fat: 2.5, fiber: 10.7, allergens: ['gluten'], tags: ['gluten'], unit: null, source: 'USDA SR28 20080' },
  { id: 'pan_integral', name: 'Pan integral de molde', category: 'grains', kcal: 252, protein: 12.4, carbs: 42.7, fat: 3.5, fiber: 6.0, allergens: ['gluten'], tags: ['gluten', 'packaged'], unit: { label: 'rebanada', grams: 30 }, source: 'USDA SR28 18075' },
  { id: 'pan_blanco', name: 'Pan blanco de molde', category: 'grains', kcal: 266, protein: 8.8, carbs: 49.4, fat: 3.3, fiber: 2.7, allergens: ['gluten'], tags: ['gluten', 'packaged'], unit: { label: 'rebanada', grams: 30 }, source: 'USDA SR28 18069' },
  { id: 'pan_barra', name: 'Pan de barra', category: 'grains', kcal: 272, protein: 10.8, carbs: 51.9, fat: 2.4, fiber: 2.2, allergens: ['gluten'], tags: ['gluten'], unit: null, source: 'USDA SR28 18029' },
  { id: 'pan_centeno', name: 'Pan de centeno', category: 'grains', kcal: 259, protein: 8.5, carbs: 48.3, fat: 3.3, fiber: 5.8, allergens: ['gluten'], tags: ['gluten'], unit: { label: 'rebanada', grams: 30 }, source: 'USDA SR28 18060' },
  { id: 'tostadas_centeno', name: 'Pan tostado de centeno (crispbread)', category: 'grains', kcal: 366, protein: 7.9, carbs: 82.2, fat: 1.3, fiber: 16.5, allergens: ['gluten'], tags: ['gluten', 'packaged'], unit: { label: 'unidad', grams: 10 }, source: 'USDA SR28 18216' },
  { id: 'tortitas_arroz', name: 'Tortitas de arroz integral', category: 'grains', kcal: 387, protein: 8.2, carbs: 81.5, fat: 2.8, fiber: 4.2, allergens: [], tags: ['packaged'], unit: { label: 'unidad', grams: 9 }, source: 'USDA SR28 19816' },
  { id: 'tortilla_trigo', name: 'Tortilla de trigo (wrap)', category: 'grains', kcal: 297, protein: 8.0, carbs: 49.3, fat: 7.6, fiber: 2.4, allergens: ['gluten'], tags: ['gluten', 'packaged'], unit: { label: 'unidad', grams: 45 }, source: 'USDA SR28 18970' },
  { id: 'bagel', name: 'Bagel', category: 'grains', kcal: 264, protein: 10.6, carbs: 52.4, fat: 1.3, fiber: 1.6, allergens: ['gluten'], tags: ['gluten', 'packaged'], unit: { label: 'unidad', grams: 100 }, source: 'USDA SR28 18001' },
  { id: 'galletas_integrales', name: 'Crackers integrales', category: 'grains', kcal: 427, protein: 10.6, carbs: 69.5, fat: 14.1, fiber: 10.3, allergens: ['gluten'], tags: ['gluten', 'packaged'], unit: null, source: 'USDA SR28 18235' },
  { id: 'copos_maiz', name: 'Copos de maíz', category: 'grains', kcal: 357, protein: 7.5, carbs: 84.1, fat: 0.4, fiber: 3.3, allergens: ['gluten'], tags: ['gluten', 'packaged'], unit: null, source: 'USDA SR28 08020' },
  { id: 'granola', name: 'Granola casera', category: 'grains', kcal: 489, protein: 13.7, carbs: 53.9, fat: 24.3, fiber: 8.9, allergens: ['gluten', 'nuts'], tags: ['gluten', 'honey', 'packaged'], unit: null, source: 'USDA SR28 08037' },
  { id: 'patata', name: 'Patata (en crudo)', category: 'vegetables', kcal: 77, protein: 2.0, carbs: 17.5, fat: 0.1, fiber: 2.1, allergens: [], tags: [], unit: { label: 'unidad', grams: 200 }, source: 'USDA SR28 11352' },
  { id: 'patata_cocida', name: 'Patata cocida', category: 'vegetables', kcal: 87, protein: 1.9, carbs: 20.1, fat: 0.1, fiber: 1.8, allergens: [], tags: [], unit: null, source: 'USDA SR28 11365' },
  { id: 'boniato', name: 'Boniato (en crudo)', category: 'vegetables', kcal: 86, protein: 1.6, carbs: 20.1, fat: 0.1, fiber: 3.0, allergens: [], tags: [], unit: { label: 'unidad', grams: 200 }, source: 'USDA SR28 11507' },
  { id: 'garbanzos', name: 'Garbanzos secos (en crudo)', category: 'legumes', kcal: 378, protein: 20.5, carbs: 63.0, fat: 6.0, fiber: 12.2, allergens: [], tags: [], unit: null, source: 'USDA SR28 16056' },
  { id: 'garbanzos_cocidos', name: 'Garbanzos cocidos (bote), escurridos', category: 'legumes', kcal: 138, protein: 7.0, carbs: 22.9, fat: 2.5, fiber: 6.3, allergens: [], tags: [], unit: null, source: 'USDA SR28 16359' },
  { id: 'lentejas', name: 'Lentejas secas (en crudo)', category: 'legumes', kcal: 352, protein: 24.6, carbs: 63.4, fat: 1.1, fiber: 10.7, allergens: [], tags: [], unit: null, source: 'USDA SR28 16069' },
  { id: 'lentejas_cocidas', name: 'Lentejas cocidas', category: 'legumes', kcal: 116, protein: 9.0, carbs: 20.1, fat: 0.4, fiber: 7.9, allergens: [], tags: [], unit: null, source: 'USDA SR28 16070' },
  { id: 'alubias_rojas', name: 'Alubias rojas secas (en crudo)', category: 'legumes', kcal: 333, protein: 23.6, carbs: 60.0, fat: 0.8, fiber: 24.9, allergens: [], tags: [], unit: null, source: 'USDA SR28 16027' },
  { id: 'alubias_rojas_cocidas', name: 'Alubias rojas cocidas (bote), escurridas', category: 'legumes', kcal: 121, protein: 8.1, carbs: 20.8, fat: 0.9, fiber: 6.0, allergens: [], tags: [], unit: null, source: 'USDA SR28 16335' },
  { id: 'alubias_blancas', name: 'Alubias blancas secas (en crudo)', category: 'legumes', kcal: 333, protein: 23.4, carbs: 60.3, fat: 0.8, fiber: 15.2, allergens: [], tags: [], unit: null, source: 'USDA SR28 16049' },
  { id: 'frijoles_negros', name: 'Frijoles negros secos (en crudo)', category: 'legumes', kcal: 341, protein: 21.6, carbs: 62.4, fat: 1.4, fiber: 15.5, allergens: [], tags: [], unit: null, source: 'USDA SR28 16014' },
  { id: 'guisantes', name: 'Guisantes', category: 'vegetables', kcal: 81, protein: 5.4, carbs: 14.4, fat: 0.4, fiber: 5.7, allergens: [], tags: [], unit: null, source: 'USDA SR28 11304' },
  { id: 'edamame', name: 'Edamame', category: 'legumes', kcal: 109, protein: 11.2, carbs: 7.6, fat: 4.7, fiber: 4.8, allergens: ['soy'], tags: [], unit: null, source: 'USDA SR28 11211' },
  { id: 'soja_seca', name: 'Soja seca (en crudo)', category: 'legumes', kcal: 446, protein: 36.5, carbs: 30.2, fat: 19.9, fiber: 9.3, allergens: ['soy'], tags: [], unit: null, source: 'USDA SR28 16108' },
  { id: 'hummus', name: 'Hummus', category: 'legumes', kcal: 166, protein: 7.9, carbs: 14.3, fat: 9.6, fiber: 6.0, allergens: ['sesame'], tags: ['packaged'], unit: { label: 'cucharada', grams: 15 }, source: 'USDA SR28 16158' },
  { id: 'brocoli', name: 'Brócoli', category: 'vegetables', kcal: 34, protein: 2.8, carbs: 6.6, fat: 0.4, fiber: 2.6, allergens: [], tags: [], unit: null, source: 'USDA SR28 11090' },
  { id: 'espinacas', name: 'Espinacas', category: 'vegetables', kcal: 23, protein: 2.9, carbs: 3.6, fat: 0.4, fiber: 2.2, allergens: [], tags: [], unit: null, source: 'USDA SR28 11457' },
  { id: 'tomate', name: 'Tomate', category: 'vegetables', kcal: 18, protein: 0.9, carbs: 3.9, fat: 0.2, fiber: 1.2, allergens: [], tags: [], unit: { label: 'unidad', grams: 120 }, source: 'USDA SR28 11529' },
  { id: 'lechuga', name: 'Lechuga romana', category: 'vegetables', kcal: 17, protein: 1.2, carbs: 3.3, fat: 0.3, fiber: 2.1, allergens: [], tags: [], unit: null, source: 'USDA SR28 11251' },
  { id: 'rucula', name: 'Rúcula', category: 'vegetables', kcal: 25, protein: 2.6, carbs: 3.6, fat: 0.7, fiber: 1.6, allergens: [], tags: [], unit: null, source: 'USDA SR28 11959' },
  { id: 'kale', name: 'Kale', category: 'vegetables', kcal: 49, protein: 4.3, carbs: 8.8, fat: 0.9, fiber: 3.6, allergens: [], tags: [], unit: null, source: 'USDA SR28 11233' },
  { id: 'zanahoria', name: 'Zanahoria', category: 'vegetables', kcal: 41, protein: 0.9, carbs: 9.6, fat: 0.2, fiber: 2.8, allergens: [], tags: [], unit: { label: 'unidad', grams: 70 }, source: 'USDA SR28 11124' },
  { id: 'cebolla', name: 'Cebolla', category: 'vegetables', kcal: 40, protein: 1.1, carbs: 9.3, fat: 0.1, fiber: 1.7, allergens: [], tags: [], unit: { label: 'unidad', grams: 110 }, source: 'USDA SR28 11282' },
  { id: 'puerro', name: 'Puerro', category: 'vegetables', kcal: 61, protein: 1.5, carbs: 14.2, fat: 0.3, fiber: 1.8, allergens: [], tags: [], unit: null, source: 'USDA SR28 11246' },
  { id: 'ajo', name: 'Ajo', category: 'vegetables', kcal: 149, protein: 6.4, carbs: 33.1, fat: 0.5, fiber: 2.1, allergens: [], tags: [], unit: { label: 'diente', grams: 3 }, source: 'USDA SR28 11215' },
  { id: 'pimiento_rojo', name: 'Pimiento rojo', category: 'vegetables', kcal: 31, protein: 1.0, carbs: 6.0, fat: 0.3, fiber: 2.1, allergens: [], tags: [], unit: { label: 'unidad', grams: 150 }, source: 'USDA SR28 11821' },
  { id: 'pimiento_verde', name: 'Pimiento verde', category: 'vegetables', kcal: 20, protein: 0.9, carbs: 4.6, fat: 0.2, fiber: 1.7, allergens: [], tags: [], unit: { label: 'unidad', grams: 120 }, source: 'USDA SR28 11333' },
  { id: 'pepino', name: 'Pepino', category: 'vegetables', kcal: 15, protein: 0.7, carbs: 3.6, fat: 0.1, fiber: 0.5, allergens: [], tags: [], unit: null, source: 'USDA SR28 11205' },
  { id: 'calabacin', name: 'Calabacín', category: 'vegetables', kcal: 17, protein: 1.2, carbs: 3.1, fat: 0.3, fiber: 1.0, allergens: [], tags: [], unit: { label: 'unidad', grams: 200 }, source: 'USDA SR28 11477' },
  { id: 'berenjena', name: 'Berenjena', category: 'vegetables', kcal: 25, protein: 1.0, carbs: 5.9, fat: 0.2, fiber: 3.0, allergens: [], tags: [], unit: null, source: 'USDA SR28 11209' },
  { id: 'champinones', name: 'Champiñones', category: 'vegetables', kcal: 22, protein: 3.1, carbs: 3.3, fat: 0.3, fiber: 1.0, allergens: [], tags: [], unit: null, source: 'USDA SR28 11260' },
  { id: 'coliflor', name: 'Coliflor', category: 'vegetables', kcal: 25, protein: 1.9, carbs: 5.0, fat: 0.3, fiber: 2.0, allergens: [], tags: [], unit: null, source: 'USDA SR28 11135' },
  { id: 'esparragos', name: 'Espárragos verdes', category: 'vegetables', kcal: 20, protein: 2.2, carbs: 3.9, fat: 0.1, fiber: 2.1, allergens: [], tags: [], unit: null, source: 'USDA SR28 11011' },
  { id: 'judias_verdes', name: 'Judías verdes', category: 'vegetables', kcal: 31, protein: 1.8, carbs: 7.0, fat: 0.2, fiber: 2.7, allergens: [], tags: [], unit: null, source: 'USDA SR28 11052' },
  { id: 'col', name: 'Repollo', category: 'vegetables', kcal: 25, protein: 1.3, carbs: 5.8, fat: 0.1, fiber: 2.5, allergens: [], tags: [], unit: null, source: 'USDA SR28 11109' },
  { id: 'coles_bruselas', name: 'Coles de Bruselas', category: 'vegetables', kcal: 43, protein: 3.4, carbs: 8.9, fat: 0.3, fiber: 3.8, allergens: [], tags: [], unit: null, source: 'USDA SR28 11098' },
  { id: 'calabaza', name: 'Calabaza', category: 'vegetables', kcal: 26, protein: 1.0, carbs: 6.5, fat: 0.1, fiber: 0.5, allergens: [], tags: [], unit: null, source: 'USDA SR28 11422' },
  { id: 'remolacha', name: 'Remolacha', category: 'vegetables', kcal: 43, protein: 1.6, carbs: 9.6, fat: 0.2, fiber: 2.8, allergens: [], tags: [], unit: null, source: 'USDA SR28 11080' },
  { id: 'alcachofa', name: 'Alcachofa', category: 'vegetables', kcal: 47, protein: 3.3, carbs: 10.5, fat: 0.1, fiber: 5.4, allergens: [], tags: [], unit: { label: 'unidad', grams: 120 }, source: 'USDA SR28 11007' },
  { id: 'apio', name: 'Apio', category: 'vegetables', kcal: 16, protein: 0.7, carbs: 3.0, fat: 0.2, fiber: 1.6, allergens: ['celery'], tags: [], unit: null, source: 'USDA SR28 11143' },
  { id: 'maiz_dulce', name: 'Maíz dulce en lata, escurrido', category: 'vegetables', kcal: 67, protein: 2.3, carbs: 14.3, fat: 1.2, fiber: 2.0, allergens: [], tags: [], unit: null, source: 'USDA SR28 11172' },
  { id: 'tomate_triturado', name: 'Tomate triturado en lata', category: 'pantry', kcal: 32, protein: 1.6, carbs: 7.3, fat: 0.3, fiber: 1.9, allergens: [], tags: [], unit: null, source: 'USDA SR28 11693' },
  { id: 'salsa_tomate', name: 'Salsa de tomate', category: 'pantry', kcal: 24, protein: 1.2, carbs: 5.3, fat: 0.3, fiber: 1.5, allergens: [], tags: ['packaged'], unit: null, source: 'USDA SR28 11549' },
  { id: 'aguacate', name: 'Aguacate', category: 'fruit', kcal: 160, protein: 2.0, carbs: 8.5, fat: 14.7, fiber: 6.7, allergens: [], tags: [], unit: { label: 'unidad', grams: 150 }, source: 'USDA SR28 09037' },
  { id: 'aceitunas', name: 'Aceitunas negras', category: 'fats', kcal: 115, protein: 0.8, carbs: 6.3, fat: 10.7, fiber: 3.2, allergens: [], tags: [], unit: null, source: 'USDA SR28 09193' },
  { id: 'platano', name: 'Plátano', category: 'fruit', kcal: 89, protein: 1.1, carbs: 22.8, fat: 0.3, fiber: 2.6, allergens: [], tags: [], unit: { label: 'unidad', grams: 120 }, source: 'USDA SR28 09040' },
  { id: 'manzana', name: 'Manzana', category: 'fruit', kcal: 52, protein: 0.3, carbs: 13.8, fat: 0.2, fiber: 2.4, allergens: [], tags: [], unit: { label: 'unidad', grams: 180 }, source: 'USDA SR28 09003' },
  { id: 'naranja', name: 'Naranja', category: 'fruit', kcal: 47, protein: 0.9, carbs: 11.8, fat: 0.1, fiber: 2.4, allergens: [], tags: [], unit: { label: 'unidad', grams: 150 }, source: 'USDA SR28 09200' },
  { id: 'mandarina', name: 'Mandarina', category: 'fruit', kcal: 53, protein: 0.8, carbs: 13.3, fat: 0.3, fiber: 1.8, allergens: [], tags: [], unit: { label: 'unidad', grams: 80 }, source: 'USDA SR28 09218' },
  { id: 'fresas', name: 'Fresas', category: 'fruit', kcal: 32, protein: 0.7, carbs: 7.7, fat: 0.3, fiber: 2.0, allergens: [], tags: [], unit: null, source: 'USDA SR28 09316' },
  { id: 'arandanos', name: 'Arándanos', category: 'fruit', kcal: 57, protein: 0.7, carbs: 14.5, fat: 0.3, fiber: 2.4, allergens: [], tags: [], unit: null, source: 'USDA SR28 09050' },
  { id: 'frambuesas', name: 'Frambuesas', category: 'fruit', kcal: 52, protein: 1.2, carbs: 11.9, fat: 0.7, fiber: 6.5, allergens: [], tags: [], unit: null, source: 'USDA SR28 09302' },
  { id: 'uvas', name: 'Uvas', category: 'fruit', kcal: 69, protein: 0.7, carbs: 18.1, fat: 0.2, fiber: 0.9, allergens: [], tags: [], unit: null, source: 'USDA SR28 09132' },
  { id: 'pera', name: 'Pera', category: 'fruit', kcal: 57, protein: 0.4, carbs: 15.2, fat: 0.1, fiber: 3.1, allergens: [], tags: [], unit: { label: 'unidad', grams: 170 }, source: 'USDA SR28 09252' },
  { id: 'kiwi', name: 'Kiwi', category: 'fruit', kcal: 61, protein: 1.1, carbs: 14.7, fat: 0.5, fiber: 3.0, allergens: [], tags: [], unit: { label: 'unidad', grams: 75 }, source: 'USDA SR28 09148' },
  { id: 'pina', name: 'Piña', category: 'fruit', kcal: 50, protein: 0.5, carbs: 13.1, fat: 0.1, fiber: 1.4, allergens: [], tags: [], unit: null, source: 'USDA SR28 09266' },
  { id: 'mango', name: 'Mango', category: 'fruit', kcal: 60, protein: 0.8, carbs: 15.0, fat: 0.4, fiber: 1.6, allergens: [], tags: [], unit: null, source: 'USDA SR28 09176' },
  { id: 'melocoton', name: 'Melocotón', category: 'fruit', kcal: 39, protein: 0.9, carbs: 9.5, fat: 0.2, fiber: 1.5, allergens: [], tags: [], unit: { label: 'unidad', grams: 150 }, source: 'USDA SR28 09236' },
  { id: 'sandia', name: 'Sandía', category: 'fruit', kcal: 30, protein: 0.6, carbs: 7.5, fat: 0.1, fiber: 0.4, allergens: [], tags: [], unit: null, source: 'USDA SR28 09326' },
  { id: 'melon', name: 'Melón cantalupo', category: 'fruit', kcal: 34, protein: 0.8, carbs: 8.2, fat: 0.2, fiber: 0.9, allergens: [], tags: [], unit: null, source: 'USDA SR28 09181' },
  { id: 'cerezas', name: 'Cerezas', category: 'fruit', kcal: 63, protein: 1.1, carbs: 16.0, fat: 0.2, fiber: 2.1, allergens: [], tags: [], unit: null, source: 'USDA SR28 09070' },
  { id: 'ciruela', name: 'Ciruela', category: 'fruit', kcal: 46, protein: 0.7, carbs: 11.4, fat: 0.3, fiber: 1.4, allergens: [], tags: [], unit: { label: 'unidad', grams: 65 }, source: 'USDA SR28 09279' },
  { id: 'granada', name: 'Granada', category: 'fruit', kcal: 83, protein: 1.7, carbs: 18.7, fat: 1.2, fiber: 4.0, allergens: [], tags: [], unit: null, source: 'USDA SR28 09286' },
  { id: 'higos', name: 'Higos', category: 'fruit', kcal: 74, protein: 0.8, carbs: 19.2, fat: 0.3, fiber: 2.9, allergens: [], tags: [], unit: { label: 'unidad', grams: 50 }, source: 'USDA SR28 09089' },
  { id: 'caqui', name: 'Caqui', category: 'fruit', kcal: 70, protein: 0.6, carbs: 18.6, fat: 0.2, fiber: 3.6, allergens: [], tags: [], unit: { label: 'unidad', grams: 170 }, source: 'USDA SR28 09263' },
  { id: 'limon', name: 'Limón', category: 'fruit', kcal: 29, protein: 1.1, carbs: 9.3, fat: 0.3, fiber: 2.8, allergens: [], tags: [], unit: null, source: 'USDA SR28 09150' },
  { id: 'datiles', name: 'Dátiles Medjool', category: 'fruit', kcal: 277, protein: 1.8, carbs: 75.0, fat: 0.1, fiber: 6.7, allergens: [], tags: [], unit: { label: 'unidad', grams: 24 }, source: 'USDA SR28 09421' },
  { id: 'pasas', name: 'Uvas pasas', category: 'fruit', kcal: 299, protein: 3.1, carbs: 79.2, fat: 0.5, fiber: 3.7, allergens: [], tags: [], unit: null, source: 'USDA SR28 09298' },
  { id: 'orejones', name: 'Orejones de albaricoque', category: 'fruit', kcal: 241, protein: 3.4, carbs: 62.6, fat: 0.5, fiber: 7.3, allergens: ['sulphites'], tags: [], unit: null, source: 'USDA SR28 09032' },
  { id: 'higos_secos', name: 'Higos secos', category: 'fruit', kcal: 249, protein: 3.3, carbs: 63.9, fat: 0.9, fiber: 9.8, allergens: [], tags: [], unit: null, source: 'USDA SR28 09094' },
  { id: 'zumo_naranja', name: 'Zumo de naranja natural', category: 'drinks', kcal: 45, protein: 0.7, carbs: 10.4, fat: 0.2, fiber: 0.2, allergens: [], tags: [], unit: { label: 'vaso', grams: 200 }, source: 'USDA SR28 09206' },
  { id: 'almendras', name: 'Almendras crudas', category: 'nuts', kcal: 579, protein: 21.1, carbs: 21.6, fat: 49.9, fiber: 12.5, allergens: ['nuts'], tags: [], unit: null, source: 'USDA SR28 12061' },
  { id: 'nueces', name: 'Nueces', category: 'nuts', kcal: 654, protein: 15.2, carbs: 13.7, fat: 65.2, fiber: 6.7, allergens: ['nuts'], tags: [], unit: null, source: 'USDA SR28 12155' },
  { id: 'anacardos', name: 'Anacardos crudos', category: 'nuts', kcal: 553, protein: 18.2, carbs: 30.2, fat: 43.9, fiber: 3.3, allergens: ['nuts'], tags: [], unit: null, source: 'USDA SR28 12087' },
  { id: 'avellanas', name: 'Avellanas', category: 'nuts', kcal: 628, protein: 14.9, carbs: 16.7, fat: 60.8, fiber: 9.7, allergens: ['nuts'], tags: [], unit: null, source: 'USDA SR28 12120' },
  { id: 'pistachos', name: 'Pistachos', category: 'nuts', kcal: 560, protein: 20.2, carbs: 27.2, fat: 45.3, fiber: 10.6, allergens: ['nuts'], tags: [], unit: null, source: 'USDA SR28 12151' },
  { id: 'cacahuetes', name: 'Cacahuetes crudos', category: 'nuts', kcal: 567, protein: 25.8, carbs: 16.1, fat: 49.2, fiber: 8.5, allergens: ['peanut'], tags: [], unit: null, source: 'USDA SR28 16087' },
  { id: 'crema_cacahuete', name: 'Crema de cacahuete sin sal', category: 'nuts', kcal: 598, protein: 22.2, carbs: 22.3, fat: 51.4, fiber: 5.0, allergens: ['peanut'], tags: ['packaged'], unit: { label: 'cucharada', grams: 16 }, source: 'USDA SR28 16398' },
  { id: 'crema_almendra', name: 'Crema de almendra sin sal', category: 'nuts', kcal: 614, protein: 21.0, carbs: 18.8, fat: 55.5, fiber: 10.3, allergens: ['nuts'], tags: ['packaged'], unit: { label: 'cucharada', grams: 16 }, source: 'USDA SR28 12195' },
  { id: 'semillas_chia', name: 'Semillas de chía', category: 'nuts', kcal: 486, protein: 16.5, carbs: 42.1, fat: 30.7, fiber: 34.4, allergens: [], tags: [], unit: { label: 'cucharada', grams: 12 }, source: 'USDA SR28 12006' },
  { id: 'semillas_lino', name: 'Semillas de lino', category: 'nuts', kcal: 534, protein: 18.3, carbs: 28.9, fat: 42.2, fiber: 27.3, allergens: [], tags: [], unit: { label: 'cucharada', grams: 10 }, source: 'USDA SR28 12220' },
  { id: 'pipas_girasol', name: 'Pipas de girasol peladas', category: 'nuts', kcal: 584, protein: 20.8, carbs: 20.0, fat: 51.5, fiber: 8.6, allergens: [], tags: [], unit: null, source: 'USDA SR28 12036' },
  { id: 'pipas_calabaza', name: 'Pipas de calabaza peladas', category: 'nuts', kcal: 559, protein: 30.2, carbs: 10.7, fat: 49.0, fiber: 6.0, allergens: [], tags: [], unit: null, source: 'USDA SR28 12014' },
  { id: 'sesamo', name: 'Sésamo', category: 'nuts', kcal: 573, protein: 17.7, carbs: 23.4, fat: 49.7, fiber: 11.8, allergens: ['sesame'], tags: [], unit: { label: 'cucharada', grams: 9 }, source: 'USDA SR28 12023' },
  { id: 'tahini', name: 'Tahini (crema de sésamo)', category: 'nuts', kcal: 592, protein: 17.4, carbs: 21.5, fat: 53.0, fiber: 4.7, allergens: ['sesame'], tags: ['packaged'], unit: { label: 'cucharada', grams: 15 }, source: 'USDA SR28 12698' },
  { id: 'aceite_oliva', name: 'Aceite de oliva', category: 'fats', kcal: 884, protein: 0.0, carbs: 0.0, fat: 100.0, fiber: 0.0, allergens: [], tags: [], unit: { label: 'cucharada', grams: 13 }, source: 'USDA SR28 04053' },
  { id: 'aceite_girasol', name: 'Aceite de girasol alto oleico', category: 'fats', kcal: 884, protein: 0.0, carbs: 0.0, fat: 100.0, fiber: 0.0, allergens: [], tags: [], unit: { label: 'cucharada', grams: 13 }, source: 'USDA SR28 04584' },
  { id: 'mayonesa', name: 'Mayonesa', category: 'fats', kcal: 680, protein: 1.0, carbs: 0.6, fat: 74.8, fiber: 0.0, allergens: ['egg'], tags: ['egg', 'packaged'], unit: { label: 'cucharada', grams: 14 }, source: 'USDA SR28 04025' },
  { id: 'pesto', name: 'Salsa pesto', category: 'fats', kcal: 418, protein: 9.8, carbs: 10.1, fat: 37.6, fiber: 1.8, allergens: ['milk', 'nuts'], tags: ['dairy', 'packaged'], unit: { label: 'cucharada', grams: 16 }, source: 'USDA SR28 06626' },
  { id: 'miel', name: 'Miel', category: 'pantry', kcal: 304, protein: 0.3, carbs: 82.4, fat: 0.0, fiber: 0.2, allergens: [], tags: ['honey'], unit: { label: 'cucharadita', grams: 7 }, source: 'USDA SR28 19296' },
  { id: 'mermelada', name: 'Mermelada', category: 'pantry', kcal: 278, protein: 0.4, carbs: 68.9, fat: 0.1, fiber: 1.1, allergens: [], tags: ['packaged'], unit: { label: 'cucharada', grams: 20 }, source: 'USDA SR28 19297' },
  { id: 'azucar', name: 'Azúcar', category: 'pantry', kcal: 387, protein: 0.0, carbs: 100.0, fat: 0.0, fiber: 0.0, allergens: [], tags: [], unit: { label: 'cucharadita', grams: 4 }, source: 'USDA SR28 19335' },
  { id: 'cacao_puro', name: 'Cacao puro en polvo sin azúcar', category: 'pantry', kcal: 228, protein: 19.6, carbs: 57.9, fat: 13.7, fiber: 37.0, allergens: [], tags: [], unit: { label: 'cucharada', grams: 6 }, source: 'USDA SR28 19165' },
  { id: 'chocolate_negro', name: 'Chocolate negro 70-85 %', category: 'pantry', kcal: 598, protein: 7.8, carbs: 45.9, fat: 42.6, fiber: 10.9, allergens: ['milk', 'soy'], tags: ['dairy', 'packaged'], unit: { label: 'onza', grams: 10 }, source: 'USDA SR28 19904' },
  { id: 'canela', name: 'Canela molida', category: 'pantry', kcal: 247, protein: 4.0, carbs: 80.6, fat: 1.2, fiber: 53.1, allergens: [], tags: [], unit: null, source: 'USDA SR28 02010' },
  { id: 'mostaza', name: 'Mostaza', category: 'pantry', kcal: 60, protein: 3.7, carbs: 5.8, fat: 3.3, fiber: 4.0, allergens: ['mustard'], tags: ['packaged'], unit: { label: 'cucharadita', grams: 5 }, source: 'USDA SR28 02046' },
  { id: 'salsa_soja', name: 'Salsa de soja (tamari)', category: 'pantry', kcal: 60, protein: 10.5, carbs: 5.6, fat: 0.1, fiber: 0.8, allergens: ['soy', 'gluten'], tags: ['gluten', 'packaged'], unit: { label: 'cucharada', grams: 16 }, source: 'USDA SR28 16124' },
  { id: 'vinagre_balsamico', name: 'Vinagre balsámico', category: 'pantry', kcal: 88, protein: 0.5, carbs: 17.0, fat: 0.0, fiber: 0, allergens: ['sulphites'], tags: ['packaged'], unit: { label: 'cucharada', grams: 16 }, source: 'USDA SR28 02069' },
  { id: 'ketchup', name: 'Kétchup', category: 'pantry', kcal: 101, protein: 1.0, carbs: 27.4, fat: 0.1, fiber: 0.3, allergens: [], tags: ['packaged'], unit: { label: 'cucharada', grams: 17 }, source: 'USDA SR28 11935' },
  { id: 'barrita_cereales', name: 'Barrita de cereales', category: 'pantry', kcal: 443, protein: 7.4, carbs: 67.3, fat: 17.2, fiber: 4.6, allergens: ['gluten'], tags: ['gluten', 'honey', 'packaged'], unit: { label: 'unidad', grams: 28 }, source: 'USDA SR28 19020' },
  { id: 'cafe', name: 'Café solo', category: 'drinks', kcal: 1, protein: 0.1, carbs: 0.0, fat: 0.0, fiber: 0.0, allergens: [], tags: [], unit: { label: 'taza', grams: 240 }, source: 'USDA SR28 14209' },
  { id: 'te', name: 'Té', category: 'drinks', kcal: 1, protein: 0.0, carbs: 0.3, fat: 0.0, fiber: 0.0, allergens: [], tags: [], unit: { label: 'taza', grams: 240 }, source: 'USDA SR28 14355' },
]

const BY_ID = new Map(FOODS.map((f) => [f.id, f]))

export function foodById(id: string): Food | undefined {
  return BY_ID.get(id)
}
