// 한 화면에서 문제가 나도 앱 전체가 멈추지 않고, 아이가 홈으로 돌아갈 수 있게 합니다.
import { Component, type ReactNode } from 'react';
import { recordProblem } from '../core/errors';
import { Icon } from './icons';

export class ErrorBoundary extends Component<{ onHome: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(e: unknown) {
    recordProblem(e);
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="screen">
        <div className="scroll center-col">
          <Icon name="house" size={120} />
          <h1 className="title">앗, 길을 잃었어요</h1>
          <p className="hint">그림은 잘 있어요. 집으로 돌아가요!</p>
          <button type="button" className="cta" onClick={this.props.onHome}>🏠 홈으로 가기</button>
        </div>
      </div>
    );
  }
}
