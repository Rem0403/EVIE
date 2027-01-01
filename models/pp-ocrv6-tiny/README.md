# PP-OCRv6 tiny

Thank you to the PaddlePaddle team, who made these two models and share them under Apache 2.0 (`LICENSE`). They read the
medicine labels in EVIE, on the phone. They're unchanged, apart from their file names.

| File | From Hugging Face | SHA-256 |
|---|---|---|
| `find.onnx`: finds the lines of text | [PaddlePaddle/PP-OCRv6_tiny_det_onnx](https://huggingface.co/PaddlePaddle/PP-OCRv6_tiny_det_onnx), `inference.onnx` | `193bab7a04fca699a6c82e6abb5b81bdb28177f0abd4062552b04908dafb19f8` |
| `read.onnx`: reads one line | [PaddlePaddle/PP-OCRv6_tiny_rec_onnx](https://huggingface.co/PaddlePaddle/PP-OCRv6_tiny_rec_onnx), `inference.onnx` | `9ef676d6ed3c88256a2d92c640c44f25b0c40947e111b14b8be8f594091563e6` |
| `characters.txt`: the characters it knows, in order | the same, from `inference.yml` | |

Downloaded 2027-01-01. `LICENSE-onnxruntime` (MIT) is for ONNX Runtime Web, which runs them.
