-- Uma linha por apelido em cada fase, com o melhor tempo dele. Quem sai do top 10 continua guardado aqui.
CREATE TABLE recordes (
  fase    TEXT    NOT NULL,
  chave   TEXT    NOT NULL, -- o apelido sem acento nem pontuação: "João" e "JOAO" são o mesmo
  apelido TEXT    NOT NULL,
  tempo   INTEGER NOT NULL, -- milésimos de segundo
  piloto  TEXT    NOT NULL DEFAULT '',
  quando  INTEGER NOT NULL, -- data do recorde, em ms
  PRIMARY KEY (fase, chave)
) WITHOUT ROWID;
CREATE INDEX recordes_tempo ON recordes (fase, tempo, quando);
