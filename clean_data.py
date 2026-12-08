"""Lam sach qogdata_full.csv -> data.js.  Chay: python clean_data.py qogdata_full.csv data.js"""
import csv, json, sys

src, dst = sys.argv[1], sys.argv[2]
with open(src, encoding="utf-8-sig", newline="") as f:
    r = csv.reader(f, delimiter=";")
    head = [h.strip().rstrip(",") for h in next(r)]
    rows = [dict(zip(head, (v.strip().rstrip(",") for v in line))) for line in r if line]

num = lambda v: float(v.replace(",", ".")) if v else None
data, names = {}, {}
for x in sorted(rows, key=lambda x: int(x["year"])):
    key = (x["ccodealp"], int(x["year"]))
    assert key not in data, f"Trung dong: {key}"
    names[key[0]] = x["cname"]  # ten cua nam moi nhat
    data[key] = x
years = range(min(k[1] for k in data), max(k[1] for k in data) + 1)

out = []
for iso in sorted(names, key=names.get):
    for y in years:
        x = data.get((iso, y), {})  # nam khong co dong nao -> null
        pick = lambda p: {k: num(x.get(p + s, "")) for k, s in (("both", "t"), ("female", "f"), ("male", "m"))}
        out.append({"iso3": iso, "country": names[iso], "year": y, "le": pick("who_le"), "hale": pick("who_hale")})

with open(dst, "w", encoding="utf-8") as f:
    f.write("window.HEALTH_DATA = [\n" + ",\n".join(json.dumps(o, ensure_ascii=False, separators=(",", ":")) for o in out) + "\n];\n")
print(len(rows), "dong goc;", len(names), "nuoc;", len(out), "dong xuat;", len(out) - len(data), "dong null")
