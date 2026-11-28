"""
Arma src/identidades.json: por cada equipo de API-Sports, su abreviatura, nombre
corto, sus dos colores y su división (NFL). API-Sports no trae colores; los
colores públicos de cada equipo se toman de ESPN, como en la v1. Se corre a mano
una vez por temporada:

  python3 -I scripts/identidades.py <carpeta con las respuestas de /teams de API-Sports>

En la carpeta: mx-eq.json, laliga-eq.json, premier-eq.json, seriea-eq.json,
ucl-eq.json y nfl-eq.json. Escribe la lista de los que no emparejó, para revisarlos.
"""
import difflib, json, re, sys, unicodedata, urllib.request, os

ESPN = {"liga-mx": "soccer/mex.1", "laliga": "soccer/esp.1", "premier": "soccer/eng.1", "serie-a": "soccer/ita.1", "champions": "soccer/uefa.champions", "nfl": "football/nfl"}
ARCHIVOS = {"liga-mx": "mx-eq.json", "laliga": "laliga-eq.json", "premier": "premier-eq.json", "serie-a": "seriea-eq.json", "champions": "ucl-eq.json", "nfl": "nfl-eq.json"}
# Los de la Champions que juegan una liga de las nuestras se buscan también ahí.
EXTRA_CHAMPIONS = ["soccer/esp.1", "soccer/eng.1", "soccer/ita.1", "soccer/ger.1", "soccer/fra.1", "soccer/por.1", "soccer/ned.1", "soccer/bel.1", "soccer/tur.1", "soccer/sco.1", "soccer/aut.1", "soccer/gre.1", "soccer/den.1", "soccer/sui.1", "soccer/cze.1", "soccer/nor.1", "soccer/cro.1", "soccer/srb.1", "soccer/ukr.1"]
DIVISIONES = {
  "AFC Este": ["Buffalo Bills", "Miami Dolphins", "New England Patriots", "New York Jets"],
  "AFC Norte": ["Baltimore Ravens", "Cincinnati Bengals", "Cleveland Browns", "Pittsburgh Steelers"],
  "AFC Sur": ["Houston Texans", "Indianapolis Colts", "Jacksonville Jaguars", "Tennessee Titans"],
  "AFC Oeste": ["Denver Broncos", "Kansas City Chiefs", "Las Vegas Raiders", "Los Angeles Chargers"],
  "NFC Este": ["Dallas Cowboys", "New York Giants", "Philadelphia Eagles", "Washington Commanders"],
  "NFC Norte": ["Chicago Bears", "Detroit Lions", "Green Bay Packers", "Minnesota Vikings"],
  "NFC Sur": ["Atlanta Falcons", "Carolina Panthers", "New Orleans Saints", "Tampa Bay Buccaneers"],
  "NFC Oeste": ["Arizona Cardinals", "Los Angeles Rams", "San Francisco 49ers", "Seattle Seahawks"],
}
DIVISION_DE = {equipo: d for d, lista in DIVISIONES.items() for equipo in lista}
# Nombres de API-Sports que no se parecen al de ESPN.
ALIAS = {
  "Santos Laguna": "Santos", "U.N.A.M. - Pumas": "Pumas UNAM", "Deportivo La Coruna": "Deportivo",
  "Tottenham": "Tottenham Hotspur", "Inter": "Internazionale", "Olympiakos Piraeus": "Olympiacos",
  "FK Crvena Zvezda": "Red Star Belgrade", "Sparta Praha": "Sparta Prague", "Dinamo Zagreb": "Dinamo Zagreb",
}
RUIDO = {"fc", "cf", "cd", "club", "de", "ac", "as", "sc", "afc", "ud", "rc", "sl", "fk", "sk", "bk", "if", "us", "ss", "the", "calcio", "1907", "1909", "1913"}

def llano(s):
    s = unicodedata.normalize("NFD", s or "").encode("ascii", "ignore").decode().lower()
    return " ".join(p for p in re.findall(r"[a-z0-9]+", s) if p not in RUIDO)

def espn(ruta):
    with urllib.request.urlopen(f"https://site.api.espn.com/apis/site/v2/sports/{ruta}/teams?limit=200", timeout=30) as r:
        datos = json.load(r)
    return [t["team"] for t in datos["sports"][0]["leagues"][0]["teams"]]

def color(x):
    return f"#{x.lower()}" if x and re.fullmatch(r"[0-9a-fA-F]{6}", x) else None

carpeta = sys.argv[1]
salida, sin_pareja = {}, []
cache = {}
for liga, archivo in ARCHIVOS.items():
    rutas = [ESPN[liga]] + (EXTRA_CHAMPIONS if liga == "champions" else [])
    candidatos = []
    for r in rutas:
        try:
            cache.setdefault(r, espn(r)); candidatos += cache[r]
        except Exception as e:
            print("sin ESPN", r, e)
    por_nombre = {}
    for c in candidatos:
        for n in (c.get("displayName"), c.get("shortDisplayName"), c.get("name"), c.get("location")):
            if n: por_nombre.setdefault(llano(n), c)
    equipos = json.load(open(os.path.join(carpeta, archivo)))["response"]
    for e in equipos:
        t = e.get("team", e)
        nombre = t["name"]
        clave = llano(ALIAS.get(nombre, nombre))
        c = por_nombre.get(clave)
        if not c:
            cerca = difflib.get_close_matches(clave, list(por_nombre), n=1, cutoff=0.72)
            c = por_nombre[cerca[0]] if cerca else None
        abrev = (t.get("code") or (c or {}).get("abbreviation") or nombre[:3]).upper()
        entrada = {
            "nombre": nombre,
            "corto": (c or {}).get("shortDisplayName") or nombre,
            "abrev": ((c or {}).get("abbreviation") or abrev).upper()[:4],
            "c1": color((c or {}).get("color")),
            "c2": color((c or {}).get("alternateColor")),
        }
        if liga == "nfl":
            entrada["division"] = DIVISION_DE.get(nombre)
        salida[f"{liga}:{t['id']}"] = entrada
        if not c:
            sin_pareja.append(f"{liga}: {nombre}")

ruta = os.path.join(os.path.dirname(__file__), "..", "src", "identidades.json")
json.dump(dict(sorted(salida.items())), open(ruta, "w"), ensure_ascii=False, indent=1)
print(f"{len(salida)} equipos; sin pareja en ESPN: {len(sin_pareja)}")
for s in sin_pareja: print("  ", s)
