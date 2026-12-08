"""Train the material head: logistic regression on image embeddings.
    python3 scripts/train-head.py emb.json [extra-emb.json ...]   -> src/generated/head.json
Embeddings come from scripts/embed-images.mjs (TrashNet, plus any local photos foldered by material)."""
import json, sys
import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import train_test_split
from sklearn.metrics import accuracy_score, confusion_matrix

rows = [r for f in sys.argv[1:] for r in json.load(open(f))]
X = np.array([r['e'] for r in rows]); y = np.array([r['c'] for r in rows])
Xtr, Xte, ytr, yte = train_test_split(X, y, test_size=.2, stratify=y, random_state=1)
m = LogisticRegression(C=16, max_iter=5000).fit(Xtr, ytr)
acc = accuracy_score(yte, m.predict(Xte)); cm = confusion_matrix(yte, m.predict(Xte), labels=m.classes_)
print(f'held-out accuracy {acc:.3f} on {len(yte)} photos'); print(list(m.classes_)); print(cm)
full = LogisticRegression(C=16, max_iter=5000).fit(X, y)
json.dump(dict(classes=[str(c) for c in full.classes_], W=np.round(full.coef_, 5).tolist(), b=np.round(full.intercept_, 5).tolist(),
               trained_on=f'{len(rows)} photos', heldout_acc=round(acc, 4), confusion=cm.tolist()), open('src/generated/head.json', 'w'))
print('wrote src/generated/head.json')
