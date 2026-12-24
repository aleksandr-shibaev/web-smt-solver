# E0 Equation Language & Interval Solver

**Live Playground:** [aleksandr-shibaev.github.io/web-smt-solver](https://aleksandr-shibaev.github.io/web-smt-solver)

A declarative constraint language and interactive browser playground for solving systems of arithmetic, bitwise, and logical equations. Instead of writing step-by-step imperative instructions, you define the mathematical conditions that unknown variables must satisfy, and the solver searches for valid values directly in your browser.

> **Note:** This project was created exclusively for educational purposes

## Quick Example

```e0
// Integer factorization
a * b = 77

a > 1
b > 1

// 8-bit signed integer, 0 fractional bits
size 8 0
```


## Web Playground

Run the interactive editor and documentation locally:

```bash
npm install
npm run dev
```

## Documentation

* **[Language Specification](docs/language-spec.md)** 
* **[Examples](docs/examples.md)**

## License

This project is open-source software licensed under the **MIT License** (see [`LICENSE`](LICENSE)).

## Third-Party Software

This project includes unofficial custom WebAssembly builds of the following open-source solvers, compiled with Emscripten:

* **[Kissat](https://github.com/arminbiere/kissat)** [`build.sh`](public/libs/wasm/build.sh) [`LICENSE`](public/libs/wasm/LICENSE).

* **[CVC5](https://github.com/cvc5/cvc5)** [`build.sh`](public/libs/cvc5/build.sh) [`LICENSE`](public/libs/cvc5/LICENSE).

