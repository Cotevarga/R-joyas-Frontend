import { Component } from 'react';

export default class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('Frontend render error:', error, info.componentStack);
  }

  render() {
    if (this.state.error) {
      return (
        <main className="container page auth" role="alert">
          <section>
            <h1>No pudimos cargar R Joyas de Plata</h1>
            <p>Ocurrió un error inesperado al mostrar esta página.</p>
            <button className="btn btn-dark btn-silver" onClick={() => window.location.reload()}>
              Recargar página
            </button>
          </section>
        </main>
      );
    }

    return this.props.children;
  }
}
