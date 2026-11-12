ALTER TABLE battle_room ADD COLUMN question_order TEXT
  CHECK (question_order IS NULL OR (json_valid(question_order) AND json_array_length(question_order) = 3));
