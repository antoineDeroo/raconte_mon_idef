-- Liens familiaux explicites, d'id à id : un enfant voit la fiche de ses parents,
-- un parent voit celle de ses enfants. Les noms du père et de la mère (Sil'Age)
-- ne servent plus qu'à proposer des liens, qu'un admin confirme.
CREATE TABLE liens_familiaux (
  parent_id INT NOT NULL REFERENCES enfants(id) ON DELETE CASCADE,
  enfant_id INT NOT NULL REFERENCES enfants(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('pere', 'mere')),
  PRIMARY KEY (parent_id, enfant_id),
  CHECK (parent_id <> enfant_id)
);
CREATE INDEX liens_familiaux_enfant_idx ON liens_familiaux (enfant_id);
-- Au plus un père et une mère par enfant.
CREATE UNIQUE INDEX liens_familiaux_role_idx ON liens_familiaux (enfant_id, role);

-- Identifiants Sil'Age des parents, s'ils sont fournis par l'export.
ALTER TABLE enfants
  ADD COLUMN id_silage_pere TEXT,
  ADD COLUMN id_silage_mere TEXT;

-- Copie non floutée des images et retouches appliquées, pour pouvoir changer le flou plus tard.
ALTER TABLE medias
  ADD COLUMN chemin_original TEXT,
  ADD COLUMN retouches JSONB;
