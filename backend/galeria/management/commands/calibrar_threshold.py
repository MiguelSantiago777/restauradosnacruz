"""
Calibra SIMILARITY_THRESHOLD e MARGEM_MINIMA (galeria/face_service.py) usando
fotos reais, em vez de confiar em valores "de manual".

Uso:
    python manage.py calibrar_threshold /caminho/para/pasta_calibracao

Estrutura esperada da pasta:

    pasta_calibracao/
        joao/
            selfie.jpg
            foto_grupo1.jpg
            foto_longe.jpg
        maria/
            selfie.jpg
            foto_grupo1.jpg
        ...

Cada subpasta = uma pessoa real do seu evento (ideal: pelo menos 3-5 pessoas,
cada uma com 2+ fotos em condições variadas: selfie, foto de longe, em grupo,
com/sem óculos etc). O script:

  1. Gera embeddings de todas as fotos com o MESMO modelo/detector usados em
     produção (face_service.MODEL_NAME / DETECTOR_BACKEND).
  2. Calcula similaridade de cosseno entre TODOS os pares:
       - pares "genuínos"  = duas fotos da MESMA pessoa
       - pares "impostores" = fotos de pessoas DIFERENTES
  3. Varre thresholds candidatos e reporta o que melhor separa genuínos de
     impostores.
  4. Sugere um valor de MARGEM_MINIMA com base na sobra de folga entre a
     distribuição genuína e o pior impostor que passaria no threshold.

Quanto mais fotos reais do evento (ângulos, iluminação, distância), mais
confiável fica a calibração.
"""
import itertools
from pathlib import Path

import numpy as np
from django.core.management.base import BaseCommand, CommandError

from galeria.face_service import CONFIANCA_MINIMA_INDEXACAO, DETECTOR_BACKEND, MODEL_NAME

EXTENSOES_VALIDAS = {".jpg", ".jpeg", ".png"}


class Command(BaseCommand):
    help = "Calibra threshold e margem de confiança do reconhecimento facial com fotos reais do evento."

    def add_arguments(self, parser):
        parser.add_argument(
            "pasta",
            type=str,
            help="Pasta com uma subpasta por pessoa, cada uma com 2+ fotos dessa pessoa",
        )

    def handle(self, *args, **options):
        from deepface import DeepFace  # import tardio: só precisa quando o comando roda de verdade

        pasta = Path(options["pasta"])
        if not pasta.is_dir():
            raise CommandError(f"Pasta não encontrada: {pasta}")

        pessoas = {}
        for p in sorted(pasta.iterdir()):
            if not p.is_dir():
                continue
            fotos = sorted(f for f in p.iterdir() if f.suffix.lower() in EXTENSOES_VALIDAS)
            if fotos:
                pessoas[p.name] = fotos

        if len(pessoas) < 2:
            raise CommandError(
                "Preciso de pelo menos 2 pessoas (subpastas), cada uma com fotos, "
                "para montar pares genuínos e impostores."
            )

        self.stdout.write(f"Modelo: {MODEL_NAME}  |  Detector: {DETECTOR_BACKEND}")
        self.stdout.write(f"Pessoas encontradas: {len(pessoas)}")
        self.stdout.write("Gerando embeddings...\n")

        embeddings = {}
        for nome, fotos in pessoas.items():
            vetores = []
            for foto in fotos:
                try:
                    reps = DeepFace.represent(
                        img_path=str(foto),
                        model_name=MODEL_NAME,
                        detector_backend=DETECTOR_BACKEND,
                        enforce_detection=True,
                        align=True,
                    )
                except Exception as exc:
                    self.stdout.write(self.style.WARNING(f"  [pulado] {nome}/{foto.name}: {exc}"))
                    continue

                melhor = max(reps, key=lambda r: r.get("face_confidence", 0))
                if melhor.get("face_confidence", 0) < CONFIANCA_MINIMA_INDEXACAO:
                    self.stdout.write(self.style.WARNING(
                        f"  [pulado] {nome}/{foto.name}: confiança de detecção baixa "
                        f"({melhor.get('face_confidence', 0):.2f})"
                    ))
                    continue
                vetores.append(np.array(melhor["embedding"], dtype=np.float32))

            if len(vetores) < 2:
                self.stdout.write(self.style.WARNING(
                    f"  {nome}: só {len(vetores)} foto(s) utilizável(is) — "
                    f"sem pares genuínos para essa pessoa, adicione mais fotos"
                ))
            embeddings[nome] = vetores

        def cos_sim(a, b):
            a_n = a / (np.linalg.norm(a) + 1e-10)
            b_n = b / (np.linalg.norm(b) + 1e-10)
            return float(np.dot(a_n, b_n))

        genuinos = [
            cos_sim(a, b)
            for vetores in embeddings.values()
            for a, b in itertools.combinations(vetores, 2)
        ]

        nomes = list(embeddings.keys())
        impostores = [
            cos_sim(a, b)
            for i in range(len(nomes))
            for j in range(i + 1, len(nomes))
            for a in embeddings[nomes[i]]
            for b in embeddings[nomes[j]]
        ]

        if not genuinos:
            raise CommandError(
                "Nenhum par genuíno gerado — cada pessoa precisa de pelo menos 2 fotos utilizáveis."
            )
        if not impostores:
            raise CommandError("Nenhum par impostor gerado — verifique as fotos.")

        genuinos_arr = np.array(genuinos)
        impostores_arr = np.array(impostores)

        self.stdout.write("")
        self.stdout.write(self.style.SUCCESS(f"Pares genuínos (mesma pessoa): {len(genuinos)}"))
        self.stdout.write(
            f"  min={genuinos_arr.min():.4f}  média={genuinos_arr.mean():.4f}  max={genuinos_arr.max():.4f}"
        )
        self.stdout.write(self.style.SUCCESS(f"Pares impostores (pessoas diferentes): {len(impostores)}"))
        self.stdout.write(
            f"  min={impostores_arr.min():.4f}  média={impostores_arr.mean():.4f}  max={impostores_arr.max():.4f}"
        )

        if genuinos_arr.min() <= impostores_arr.max():
            self.stdout.write("")
            self.stdout.write(self.style.WARNING(
                "Atenção: há sobreposição entre os scores genuínos e impostores. "
                "Nenhum threshold vai separar 100% dos casos com esse conjunto de fotos — "
                "considere fotos de melhor qualidade/mais variadas antes de confiar cegamente no número sugerido."
            ))

        candidatos = np.linspace(0.0, 1.0, 201)
        melhor_threshold, melhor_score = None, -1.0
        for t in candidatos:
            tar = (genuinos_arr >= t).mean()   # taxa de aceitação de pares genuínos
            far = (impostores_arr >= t).mean()  # taxa de falso-aceite de impostores
            score = tar - far
            if score > melhor_score:
                melhor_score, melhor_threshold = score, t

        tar_final = (genuinos_arr >= melhor_threshold).mean()
        far_final = (impostores_arr >= melhor_threshold).mean()

        self.stdout.write("")
        self.stdout.write(self.style.SUCCESS(f"Threshold sugerido: {melhor_threshold:.3f}"))
        self.stdout.write(
            f"  Nesse valor: {tar_final * 100:.1f}% dos pares genuínos passariam, "
            f"{far_final * 100:.1f}% dos pares impostores passariam por engano."
        )

        impostores_acima = impostores_arr[impostores_arr >= melhor_threshold]
        if len(impostores_acima) > 0:
            margem_sugerida = max(round(float(genuinos_arr.mean() - impostores_acima.max()), 3), 0.02)
        else:
            margem_sugerida = 0.05

        self.stdout.write(self.style.SUCCESS(f"Margem de confiança sugerida: {margem_sugerida:.3f}"))
        self.stdout.write("")
        self.stdout.write("Atualize em galeria/face_service.py:")
        self.stdout.write(f"  SIMILARITY_THRESHOLD = {melhor_threshold:.3f}")
        self.stdout.write(f"  MARGEM_MINIMA = {margem_sugerida:.3f}")
